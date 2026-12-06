class TaskError(ValueError):
    def __init__(self, message, code):
        super().__init__(message)
        self.code = code


def recovery_action(job):
    if job["error_code"] == "submission_unknown":
        return "manual_check"
    if job["state"] == "succeeded":
        return "fetch_captions" if job["error_code"] == "caption_fetch_failed" else "none"
    if job["state"] != "failed":
        return "none"
    return "resume" if job["cloud_id"] else "retry"
