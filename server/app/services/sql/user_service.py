from ...interfaces.user_interface import UserInterface

class PostgreUser (UserInterface):
      def register_user(self, user_data):
            print("Registering user in PostgreSQL with data:", user_data)

      def login_user(self, credentials):
            print("Logging in user from PostgreSQL with credentials:", credentials)

      def get_user_profile(self, user_id):
            print("Getting user profile from PostgreSQL for user ID:", user_id)

      def update_user_profile(self, user_id, updated_data):
            print("Updating user profile in PostgreSQL for user ID:", user_id, "with data:", updated_data)
      
      def delete_user(self, user_id):
            print("Deleting user from PostgreSQL with user ID:", user_id)

