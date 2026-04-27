import os
import sys
import json
import sqlite3
from datetime import datetime

# Add the project root to sys.path for backend imports
current_dir = os.path.dirname(os.path.abspath(__file__))
if current_dir not in sys.path:
    sys.path.insert(0, current_dir)

from backend.app import create_app
from backend.database.models import db, Voter, Candidate, Admin, Blockchain, SecurityLog
from backend.utils.security import hash_password

def seed_data():
    app = create_app()
    with app.app_context():
        # 1. Clear existing data to avoid duplicates and fix IDs
        print("Clearing existing data...")
        Voter.query.delete()
        Candidate.query.delete()
        Admin.query.delete()
        Blockchain.query.delete()
        SecurityLog.query.delete()
        
        # 2. Add Default Admin
        print("Adding default admin (admin / admin123)...")
        admin = Admin(
            username='admin',
            password_hash=hash_password('admin123')
        )
        db.session.add(admin)
        
        # 3. Add Default Candidates
        print("Adding default candidates...")
        cands = [
            Candidate(name='Arjun Patel', party='Progress Alliance', bio='Committed to technological advancement and student welfare.', qualification='M.Sc. Computer Science', experience='3 Years Tech Lead'),
            Candidate(name='Sneha Rao', party='Student Unity', bio='Advocating for better campus facilities and inclusive growth.', qualification='M.A. Sociology', experience='2 Years Student Council'),
            Candidate(name='Karan Mehta', party='Independent', bio='A transparent and un-biased approach to college administration.', qualification='B.Tech Mechanical', experience='1 Year Class Representative')
        ]
        db.session.bulk_save_objects(cands)
        
        # 4. Add Demo Voters
        print("Adding demo voters...")
        # Create a dummy descriptor (128 floats)
        dummy_desc = json.dumps([0.1] * 128)
        
        voters = [
            Voter(name='John Doe', vid='V1001', email='john@example.com', mobile='9876543210', dept='Computer Science', descriptor=dummy_desc),
            Voter(name='Jane Smith', vid='V1002', email='jane@example.com', mobile='9876543211', dept='Mechanical Eng.', descriptor=dummy_desc),
            Voter(name='Rahul Kumar', vid='V1003', email='rahul@example.com', mobile='9876543212', dept='Civil Engineering', descriptor=dummy_desc)
        ]
        db.session.bulk_save_objects(voters)
        
        # 5. Add Genesis Block
        print("Adding genesis block...")
        genesis = Blockchain(
            data="GENESIS",
            prev_hash="0000000000000000000000000000000000000000000000000000000000000000",
            hash="GENESIS_HASH_32_BYTES_000000000000"
        )
        db.session.add(genesis)
        
        # 6. Add initial Security Log
        print("Adding initial security log...")
        log = SecurityLog(
            event="SYSTEM_INIT",
            detail="Database seeded with demo data",
            result="green",
            risk_score=0
        )
        db.session.add(log)
        
        db.session.commit()
        print("SUCCESS: Database restored with previous/demo data!")

if __name__ == "__main__":
    seed_data()
