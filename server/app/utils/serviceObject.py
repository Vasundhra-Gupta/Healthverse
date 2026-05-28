import os

def getServiceObject(service_name):
      if(os.environ.get("DB_TYPE", "mongodb") == "mongodb"):
            match service_name:
                  case "user":
                        from ..services.mongodb.user_service import MongoUser
                        return MongoUser()
                  case "report":
                        from ..services.mongodb.report_service import MongoReport
                        return MongoReport()
                  case _:
                        print("Invalid service name specified.")
                        return None
      elif(os.environ.get("DB_TYPE", "mongodb") == "postgresql"):
            match service_name:
                  case "user":
                        from ..services.sql.user_service import PostgreUser
                        return PostgreUser()
                  case _:
                        print("Invalid service name specified.")
                        return None
      else:
            print("Invalid DB_TYPE specified. Please set DB_TYPE to either 'mongodb' or 'postgresql'.")
            return None