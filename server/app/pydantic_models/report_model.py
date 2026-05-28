import datetime

from pydantic import BaseModel

# more detailings after analysing!
class Report(BaseModel):
      report_id: str
      patient_id: str
      doctor_id: str
      report_data: dict
      created_at: datetime
      updated_at: datetime