"""
VIOLATION: Python security issues
Expected: hardcoded-secret, sql-injection
"""

# src/infrastructure/config/settings.py

# VIOLATION: Hardcoded secrets in Python
DATABASE_URL = "postgresql://admin:SuperSecret123@db.example.com:5432/mydb"
SECRET_KEY = "django-insecure-key-1234567890abcdef"
AWS_ACCESS_KEY_ID = "AKIAIOSFODNN7EXAMPLE"
AWS_SECRET_ACCESS_KEY = "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"

# VIOLATION: Debug mode in production
DEBUG = True


# src/infrastructure/database/user_queries.py
from typing import Optional


class UserQueries:
    # VIOLATION: SQL injection via string formatting
    def find_by_email(self, email: str):
        query = f"SELECT * FROM users WHERE email = '{email}'"
        return self.execute(query)

    # VIOLATION: SQL injection via .format()
    def search_users(self, name: str, limit: int = 10):
        query = "SELECT * FROM users WHERE name LIKE '%{}%' LIMIT {}".format(name, limit)
        return self.execute(query)

    # Correct way (parameterized)
    def find_by_id(self, user_id: str):
        return self.execute("SELECT * FROM users WHERE id = %s", (user_id,))

    def execute(self, query: str, params=None):
        pass
