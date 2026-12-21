from .words_business import save_word_transaction, review_transaction
from fastapi import APIRouter
from ..contracts import Attempt, Word, WordLearning
from ..db import db
from .common import error
import json

router = APIRouter()

@router.put("/api/word")
def save_word(data: Word):
    return save_word_transaction(data)


@router.patch("/api/word/{word_id}/learning")
def update_learning(word_id: int, data: WordLearning):
    with db() as c:
        if not c.execute("UPDATE word SET collocations=?,personal_example=?,memory_hint=? WHERE id=?",
                         (json.dumps(data.collocations,ensure_ascii=False),data.personal_example,data.memory_hint,word_id)).rowcount:
            error("找不到词卡。",404)
    return {"id":word_id}

@router.post("/api/word/{word_id}/review")
def review(word_id: int,attempt: Attempt):
    return review_transaction(word_id, attempt)
