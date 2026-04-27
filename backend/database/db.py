import sqlite3
import os
from flask_sqlalchemy import SQLAlchemy
from dotenv import load_dotenv

load_dotenv()
db = SQLAlchemy()

def init_db(app):
    """
    Initializes SQLAlchemy inside the Flask app context.
    Also creates a raw sqlite connection if needed via db_connection.
    """
    db_path = os.getenv('DB_PATH', 'facesecure.db')
    app.config['SQLALCHEMY_DATABASE_URI'] = f'sqlite:///{db_path}'
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
    db.init_app(app)
    
    with app.app_context():
        db.create_all()
        seed_genesis_block()
        seed_candidates()

def db_connection():
    db_path = os.getenv('DB_PATH', 'facesecure.db')
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    return conn

def seed_genesis_block():
    from .models import Blockchain
    if not Blockchain.query.first():
        genesis = Blockchain(
            data="GENESIS",
            prev_hash="0000000000000000000000000000000000000000000000000000000000000000",
            hash="GENESIS_HASH_32_BYTES_000000000000"
        )
        db.session.add(genesis)
        db.session.commit()

def seed_candidates():
    from .models import Candidate
    if not Candidate.query.first():
        cands = [
            Candidate(name='Arjun Patel', party='Progress Alliance', bio='Committed to technological advancement and student welfare.', qualification='M.Sc. Computer Science', experience='3 Years Tech Lead'),
            Candidate(name='Sneha Rao', party='Student Unity', bio='Advocating for better campus facilities and inclusive growth.', qualification='M.A. Sociology', experience='2 Years Student Council'),
            Candidate(name='Karan Mehta', party='Independent', bio='A transparent and un-biased approach to college administration.', qualification='B.Tech Mechanical', experience='1 Year Class Representative')
        ]
        db.session.bulk_save_objects(cands)
        db.session.commit()
