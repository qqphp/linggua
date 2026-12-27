"""Repair downloaded inline-tag artifacts using saved VTT, without retiming cues."""
import argparse
import json
import re
import sqlite3
from contextlib import closing
from datetime import datetime

from .captions import align_chinese, format_captions, parse_vtt
from .db import data_dir, db, media_dir


def repair_cues(cues, raw, source):
    parsed=parse_vtt(raw,source)
    key=lambda text:re.sub(r'\s+','',text)
    repaired=[]
    previous_match=None
    for cue in cues:
        match=next((index for index,row in enumerate(parsed)
                    if row[0]<=cue[0] and cue[1]<=row[1] and key(row[2])==key(cue[2])),None)
        # Only source-backed spacing artifacts qualify; keep edited/unmatched text.
        if match is not None:
            if match==previous_match and repaired and cue[3:]==repaired[-1][3:]:
                continue
            cue=[cue[0],cue[1],parsed[match][2],*cue[3:]]
        repaired.append(cue)
        previous_match=match
    return repaired


def repair_downloaded_captions(*, apply=False):
    changes=[]
    exports={}
    removed=0

    def read_source(video_id,track=None):
        suffix='.'+track['id'].replace(':','.') if track else ''
        path=media_dir()/(video_id+suffix+'.source.vtt')
        return path.read_text(encoding='utf-8-sig') if path.is_file() else None

    def clean(cues,raw):
        if raw and cues and cues[0][4]=='YouTube 自动字幕':
            return repair_cues(cues,raw,'YouTube 自动字幕')
        return [row[:] for row in cues]

    def add(table,video_id,track_id,before,after):
        nonlocal removed
        if before==after:
            return
        # Every surviving cue must retain its exact original start and end.
        original_times={(row[0],row[1]) for row in before}
        if any((row[0],row[1]) not in original_times for row in after):
            raise ValueError('Repair attempted to change a timestamp')
        changes.append({'table':table,'video_id':video_id,'track_id':track_id,'before':before,'after':after})
        removed+=len(before)-len(after)
        suffix='.'+track_id.replace(':','.') if track_id else ''
        for kind in ('srt','vtt'):
            path=media_dir()/(video_id+suffix+'.'+kind)
            if path.is_file():
                exports[path]=format_captions(after,kind).encode('utf-8')

    with db() as c:
        videos=[dict(row) for row in c.execute('SELECT id,subtitle FROM video')]
        tracks=[{**dict(row),'cues':json.loads(row['subtitle'])} for row in c.execute('SELECT * FROM caption_track')]
    for video in videos:
        current=[row for row in tracks if row['video_id']==video['id']]
        primary=next((row for row in current if row['is_primary']),None)
        chinese=next((row for row in current if row['language'].split('-')[0]=='zh' and not row['is_primary']),None)
        cleaned={row['id']:clean(row['cues'],read_source(video['id'],row)) for row in current}

        def project(before,after):
            if not chinese or not primary or primary['language'].split('-')[0]!='en':
                return after
            previous={(row[0],row[1],row[2]):row[3] for row in align_chinese(before,chinese['cues'])}
            aligned=align_chinese(after,cleaned[chinese['id']])
            return [[*row[:3],aligned[index][3] if row[3]==previous.get(tuple(row[:3])) else row[3],row[4]]
                    for index,row in enumerate(after)]

        before=json.loads(video['subtitle'])
        after=project(before,clean(before,read_source(video['id'],primary)))
        add('video',video['id'],'',before,after)
        for track in current:
            after=cleaned[track['id']]
            if track['is_primary']:
                after=project(track['cues'],after)
            add('caption_track',video['id'],track['id'],track['cues'],after)

    summary={'videos':len({row['video_id'] for row in changes}),'records':len(changes),
             'removed_display_frames':removed,'export_files':len(exports),'applied':False}
    if not apply or not changes:
        return summary

    backup=data_dir()/'backups'/('caption-cleanup-'+datetime.now().strftime('%Y%m%d-%H%M%S-%f'))
    backup.mkdir(parents=True)
    with closing(sqlite3.connect(data_dir()/'linggua.sqlite3')) as source,closing(sqlite3.connect(backup/'linggua.sqlite3')) as target:
        source.backup(target)
    (backup/'changes.json').write_text(json.dumps(changes,ensure_ascii=False,indent=2),encoding='utf-8')
    originals={path:path.read_bytes() for path in exports}
    for path,content in originals.items():
        (backup/path.name).write_bytes(content)
    try:
        with db() as c:
            c.execute('BEGIN IMMEDIATE')
            for change in changes:
                table=change['table']
                condition='id=?' if table=='video' else 'video_id=? AND id=?'
                args=(change['video_id'],) if table=='video' else (change['video_id'],change['track_id'])
                current=c.execute(f'SELECT subtitle FROM {table} WHERE {condition}',args).fetchone()
                if not current or json.loads(current[0])!=change['before']:
                    raise ValueError('Subtitles changed during repair; retry with the current data')
                c.execute(f'UPDATE {table} SET subtitle=? WHERE {condition}',
                          (json.dumps(change['after'],ensure_ascii=False),*args))
            for path,content in exports.items():
                path.write_bytes(content)
    except Exception:
        for path,content in originals.items():
            path.write_bytes(content)
        raise
    return {**summary,'applied':True,'backup':str(backup)}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply',action='store_true',help='Back up and save the repair; otherwise only report changes')
    print(json.dumps(repair_downloaded_captions(apply=parser.parse_args().apply),ensure_ascii=False,indent=2))
