import json
from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException
from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints

from ..db import db

router = APIRouter()


def valid_day(day: str) -> str:
    return date.fromisoformat(day).isoformat()


Day = Annotated[str, StringConstraints(pattern=r"^\d{4}-\d{2}-\d{2}$"), AfterValidator(valid_day)]
Key = Annotated[str, StringConstraints(pattern=r"^[a-zA-Z0-9/:_-]+$")]
Count = Annotated[int, Field(ge=0)]


class Record(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True)


class Grade(Record):
    first: bool
    independent: bool
    reviews: Count
    level: Count
    due: Day | Literal['']


class Check(Record):
    date: Day
    first: Literal[0, 1, 2]
    score: Literal[0, 1, 2]
    attempts: Count
    due: Day | Literal['']


class Practice(Record):
    independent: bool
    date: Day
    first: bool = False
    textOnly: bool = False
    evidence: Literal['pass','helped','self','text','transfer'] = 'helped'
    attempts: Count = 1
    level: Count = 0
    due: Day | Literal[''] = ''


class Difficulty(Record):
    label: str
    link: Annotated[str, StringConstraints(pattern=r'^#[a-zA-Z0-9/._-]+$')]
    reason: str
    detail: str
    date: Day
    due: Day | Literal['']
    count: Count


class Log(Record):
    results: dict[Key, Grade]
    assisted: dict[Key, bool]
    days: dict[Day, Count]
    assessments: dict[Key, Check] = {}
    course: dict[Key, Practice] = {}
    drafts: dict[Key, str] = {}
    practice: dict[Key, Practice] = {}
    difficulties: dict[Key, Difficulty] = {}
    startBand: Literal['A0','A1','A2','B1','B2','C1'] = 'A0'


class DailyLesson(Record):
    lesson: Annotated[int, Field(ge=0, lt=14)]
    step: Annotated[int, Field(ge=0, le=10)]
    review: Annotated[int, Field(ge=0, lt=14)] = 0


class Data(Record):
    path: Log
    daily: dict[Day, DailyLesson]
    writing: dict[Literal['0','1','2','3'], str]


class Save(Record):
    revision: Count
    data: Data


@router.get('/api/study-progress')
def read_progress():
    with db() as c:
        row = c.execute('SELECT revision,body FROM study_progress WHERE id=1').fetchone()
    return {'revision': row['revision'], 'data': json.loads(row['body'])} if row else {'revision': 0, 'data': None}


@router.post('/api/study-progress/validate')
def validate_progress(data: Data):
    return {'ok': True}


@router.put('/api/study-progress')
def save_progress(save: Save):
    data = save.data.model_dump(exclude_unset=True)
    body = json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(',', ':'))
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        row = c.execute('SELECT revision,body FROM study_progress WHERE id=1').fetchone()
        if row and row['body'] == body:
            return {'revision': row['revision']}
        if save.revision != (row['revision'] if row else 0):
            raise HTTPException(409, '另一窗口已更新学习记录，请比较两份记录后再保存。')
        revision = save.revision + 1
        c.execute('INSERT OR REPLACE INTO study_progress(id,revision,body) VALUES(1,?,?)', (revision, body))
    return {'revision': revision}
