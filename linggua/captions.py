import re
from .text import PlainText

PARSER_VERSION = 2


def caption_line(value):
    parser=PlainText()
    parser.feed(re.sub(r"<\d{2,}:\d{2}(?::\d{2})?\.\d{3}>","",value))
    return " ".join("".join(parser.parts).split())


def align_chinese(cues, chinese):
    return [[start,end,text,' '.join(row[2] for row in chinese if row[0]<end and row[1]>start),source]
            for start,end,text,_,source in cues]

def milliseconds(value):
    parts = value.replace(",",".").split(":")
    total = 0.0
    for part in parts:
        total = 60*total+float(part)
    return round(total*1000)

def parse_vtt(text, source):
    cues = []
    previous_lines = []
    for block in re.split(r"\n{2,}",text.replace("\r","")):
        lines = block.splitlines()
        for index,line in enumerate(lines):
            match = re.fullmatch(r"\s*([\d:.]+)\s*-->\s*([\d:.]+)(?:\s+.*)?",line)
            if not match:
                continue
            start,end = map(milliseconds,match.groups())
            # YouTube uses space-only display lines and inline word timestamps.
            content_lines = [caption_line(part) for part in lines[index+1:]]
            content_lines = [part for part in content_lines if part]
            fresh_lines = content_lines
            if source == "YouTube 自动字幕" and cues and start <= cues[-1][1]+250:
                for count in range(min(len(previous_lines),len(content_lines)),0,-1):
                    if previous_lines[-count:] == content_lines[:count]:
                        fresh_lines = content_lines[count:]
                        break
                if not fresh_lines:
                    cues[-1][1] = max(cues[-1][1],end)
            previous_lines = content_lines
            content = " ".join(fresh_lines)
            if content and end > start:
                if cues and content == cues[-1][2] and start <= cues[-1][1]+250:
                    cues[-1][1] = max(cues[-1][1],end)
                else:
                    cues.append([start,end,content,"",source])
            break
    return sorted(cues,key=lambda item:item[0])

def format_captions(cues, kind):
    def stamp(value):
        value=int(value)
        hours,remainder=divmod(value,3600000)
        minutes,remainder=divmod(remainder,60000)
        seconds,millis=divmod(remainder,1000)
        separator="," if kind=="srt" else "."
        return f"{hours:02d}:{minutes:02d}:{seconds:02d}{separator}{millis:03d}"
    blocks = [f"{index}\n{stamp(start)} --> {stamp(end)}\n{text}" for index,(start,end,text,*_) in enumerate(cues,1)]
    return ("WEBVTT\n\n" if kind=="vtt" else "")+"\n\n".join(blocks)+"\n"
