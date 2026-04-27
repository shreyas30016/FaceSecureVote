import jwt
import datetime
from functools import wraps
from flask import request, jsonify, current_app, g
import bcrypt
import os

def hash_password(password: str) -> str:
    """Hash a password with bcrypt for production security."""
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

def check_password(password: str, hashed: str) -> bool:
    """Verify a password against a bcrypt hash."""
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def generate_token(user_id, role="voter"):
    """Generate a JWT for authenticated sessions."""
    secret = current_app.config.get('SECRET_KEY', 'fallback_insecure_jwt_secret')
    payload = {
        'exp': datetime.datetime.utcnow() + datetime.timedelta(hours=2),
        'iat': datetime.datetime.utcnow(),
        'sub': str(user_id),
        'role': role
    }
    return jwt.encode(payload, secret, algorithm='HS256')

def token_required(f):
    """Middleware: Protect endpoints via JWT Bearer Token."""
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None
        auth_header = request.headers.get('Authorization')
        if auth_header and auth_header.startswith('Bearer '):
            token = auth_header.split(" ")[1]
            
        if not token:
            return jsonify({"status": "error", "message": "Authentication Token is missing!"}), 401
            
        try:
            secret = current_app.config.get('SECRET_KEY', 'fallback_insecure_jwt_secret')
            data = jwt.decode(token, secret, algorithms=["HS256"])
            g.current_user = {
                'id': data['sub'],
                'role': data.get('role', 'voter')
            }
        except jwt.ExpiredSignatureError:
            return jsonify({"status": "error", "message": "Session expired. Please log in again."}), 401
        except jwt.InvalidTokenError:
            return jsonify({"status": "error", "message": "Invalid authentication token."}), 401
            
        return f(*args, **kwargs)
    return decorated

def admin_required(f):
    """Middleware: Restrict endpoint to Admins only."""
    @wraps(f)
    def decorated(*args, **kwargs):
        if not getattr(g, 'current_user', None) or g.current_user.get('role') != 'admin':
            return jsonify({"status": "error", "message": "Admin privileges required."}), 403
        return f(*args, **kwargs)
    return decorated
