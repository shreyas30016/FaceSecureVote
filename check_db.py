import sqlite3
import os

db_path = r"d:\SHREYAS\v1\FaceSecureVote\instance\facesecure.db"

def check_table(conn, table_name):
    print(f"\n--- {table_name.upper()} ---")
    cursor = conn.cursor()
    try:
        cursor.execute(f"SELECT * FROM {table_name}")
        rows = cursor.fetchall()
        
        # Get column names
        column_names = [description[0] for description in cursor.description]
        print(" | ".join(column_names))
        print("-" * 50)
        
        for row in rows:
            print(" | ".join(map(str, row)))
            
    except sqlite3.Error as e:
        print(f"Error checking {table_name}: {e}")

def main():
    if not os.path.exists(db_path):
        print(f"Database file not found at: {db_path}")
        return
        
    conn = sqlite3.connect(db_path)
    
    # Check main tables
    check_table(conn, "voters")
    check_table(conn, "candidates")
    check_table(conn, "votes")
    check_table(conn, "admins")
    check_table(conn, "security_log")
    
    conn.close()

if __name__ == "__main__":
    main()
