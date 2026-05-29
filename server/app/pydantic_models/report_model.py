import datetime
from typing import Optional
from pydantic import BaseModel
from datetime import datetime
from .enums.processing_status import Status

# more detailings after analysing!
class Report(BaseModel):
      _id: Optional[str] = None
      report_id: str
      user_id: str
      title: str
      file_url: Optional[str] = None
      status: Status = Status.PENDING
      raw_text: Optional[str] = None
      structured_data: Optional[dict] = None
      analysis: Optional[dict] = None
      created_at: datetime = datetime.now