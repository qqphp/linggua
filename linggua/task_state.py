from .db import NOW, db

def update(job_id,state,detail="",progress=None,error_code=""):
    with db() as c:
        c.execute("UPDATE job SET state=?,detail=?,progress=?,updated=?,error_code=? WHERE id=?",
                  (state,detail,progress,NOW(),error_code,job_id))

def latest_transcription(c, video_id):
    return c.execute("""SELECT id,state,cloud_id,error_code FROM job
        WHERE kind='transcribe' AND video_id=? ORDER BY id DESC LIMIT 1""", (video_id,)).fetchone()


class TaskError(ValueError):
    def __init__(self, message, code):
        super().__init__(message)
        self.code = code


def recovery_action(job):
    if job["state"] == "succeeded":
        return "fetch_captions" if job["error_code"] == "caption_fetch_failed" else "none"
    if job["state"] != "failed":
        return "none"
    if job["error_code"] == "submission_unknown":
        return "manual_check"
    if job["error_code"] == "cloud_failed":
        return "none"
    return "resume" if job["cloud_id"] else "retry"


def available_action(job):
    action = recovery_action(job)
    if job["superseded"]:
        return "none"
    if job["kind"] == "download" and job["downloaded"] and job["state"] == "failed":
        return "none"
    if job["kind"] == "download" and action == "fetch_captions":
        return action
    if job["has_captions"] and action != "manual_check":
        return "none"
    return action
