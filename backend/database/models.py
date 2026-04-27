from .db import db
from datetime import datetime

class Voter(db.Model):
    __tablename__ = 'voters'
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name = db.Column(db.String(100), nullable=False)
    vid = db.Column(db.String(50), nullable=False, unique=True, index=True)
    email = db.Column(db.String(120), nullable=True)
    mobile = db.Column(db.String(20), nullable=True)
    dept = db.Column(db.String(100), nullable=True)
    descriptor = db.Column(db.Text, nullable=False) # JSON formatted 128-float array
    voted = db.Column(db.Boolean, default=False, index=True)
    voted_for = db.Column(db.Integer, db.ForeignKey('candidates.id'), nullable=True)
    voted_at = db.Column(db.DateTime, nullable=True)
    registered_at = db.Column(db.DateTime, default=datetime.utcnow)
    role = db.Column(db.String(20), default='voter', nullable=False)

class Admin(db.Model):
    __tablename__ = 'admins'
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    username = db.Column(db.String(50), nullable=False, unique=True)
    password_hash = db.Column(db.String(128), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class Candidate(db.Model):
    __tablename__ = 'candidates'
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name = db.Column(db.String(100), nullable=False)
    party = db.Column(db.String(100), nullable=False)
    bio = db.Column(db.Text, nullable=True)
    qualification = db.Column(db.String(200), nullable=True)
    experience = db.Column(db.String(200), nullable=True)
    photo_url = db.Column(db.Text, nullable=True) # Base64 or URL
    votes = db.Column(db.Integer, default=0)

class Vote(db.Model):
    __tablename__ = 'votes'
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    voter_id = db.Column(db.Integer, db.ForeignKey('voters.id'), unique=True, nullable=False)
    candidate_id = db.Column(db.Integer, db.ForeignKey('candidates.id'), nullable=False)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)

class Blockchain(db.Model):
    __tablename__ = 'blockchain'
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    data = db.Column(db.Text, nullable=False) # e.g. "VOTE|CANDIDATE:1"
    voter = db.Column(db.String(50), nullable=True)
    prev_hash = db.Column(db.String(64), nullable=False)
    hash = db.Column(db.String(64), nullable=False)

class SecurityLog(db.Model):
    __tablename__ = 'security_log'
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    event = db.Column(db.String(100), nullable=False)
    detail = db.Column(db.Text, nullable=False)
    result = db.Column(db.String(20), nullable=False) # 'green', 'amber', 'red'
    risk_score = db.Column(db.Integer, default=0) # 0-100 fraud metric
    anomaly_type = db.Column(db.String(100), nullable=True) # Extracted context
