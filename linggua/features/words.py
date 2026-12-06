from .words_business import save_word_transaction, review_transaction
from fastapi import APIRouter
from ..contracts import Attempt, Word

router = APIRouter()

@router.put("/api/word")
def save_word(data: Word):
    return save_word_transaction(data)

@router.post("/api/word/{word_id}/review")
def review(word_id: int,attempt: Attempt):
    return review_transaction(word_id, attempt)
