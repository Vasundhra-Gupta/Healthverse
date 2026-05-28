from ...interfaces.report_interface import ReportInterface

class MongoReport(ReportInterface):
      def generate_report(self, data):
            print("Generating report with data:", data)
      
      def get_report(self, report_id):
            print("Getting report with ID:", report_id)
      
      def delete_report(self, report_id):
            print("Deleting report with ID:", report_id)

      def update_report(self, report_id, updated_data):
            print("Updating report with ID:", report_id, "with data:", updated_data)

      