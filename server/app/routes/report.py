from fastapi import APIRouter

from ..utils.serviceObject import getServiceObject
reports_router = APIRouter()

reportObject = getServiceObject("report")

@reports_router.post("/generate")
def generate_report(data: dict):
      reportObject.generate_report(data)

@reports_router.get("/{report_id}")
def get_report(report_id: str):
      return reportObject.get_report(report_id) 

@reports_router.delete("/{report_id}")
def delete_report(report_id: str):
      return reportObject.delete_report(report_id)

@reports_router.put("/{report_id}")
def update_report(report_id: str, updated_data: dict):
      return reportObject.update_report(report_id, updated_data)