from flask import Blueprint, request, jsonify, session
from backend.database.models import db, Voter, SecurityLog
from backend.services.face_service import check_duplicate_face, match_face
from backend.services.otp_service import generate_otp, send_otp, verify_otp
from backend.utils.helpers import success_response, error_response, format_descriptor
from backend.utils.security import generate_token, token_required
import json

auth_bp = Blueprint('auth', __name__)

@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.json
    required = ['name', 'vid', 'email', 'dept']
    if not all(k in data for k in required):
        return error_response("Missing fields", 400)
        
    # Check existing vid
    if Voter.query.filter_by(vid=data['vid']).first():
        return error_response("Voter ID already registered", 400)
        
    session['reg_data'] = data
    return jsonify(success_response(message="Step 1 complete"))

@auth_bp.route('/capture-face', methods=['POST'])
def capture_face():
    data = request.json
    descriptor = data.get('descriptor') # Expecting list array
    
    if not descriptor or len(descriptor) != 128:
        return error_response("Invalid face descriptor", 400)
        
    if check_duplicate_face(descriptor):
        log = SecurityLog(event="FRAUD_DUPLICATE_REG", detail="Duplicate face match", result="red")
        db.session.add(log)
        db.session.commit()
        return error_response("FR_DUP: Face already registered", 403)
        
    session['reg_desc'] = descriptor
    otp = generate_otp()
    session['reg_otp'] = otp
    
    # Send OTP
    reg_data = session.get('reg_data', {})
    email = reg_data.get('email')
    if not send_otp(email, None, otp, reg_data.get('name', 'Voter')):
        return error_response("Failed to send registration OTP. Please check your email or try again.")
    
    return jsonify(success_response(message="OTP Sent"))

@auth_bp.route('/verify-otp', methods=['POST'])
def verify_registration_otp():
    entered_otp = request.json.get('otp')
    stored_otp = session.get('reg_otp')
    
    if not stored_otp or not verify_otp(stored_otp, entered_otp):
        return error_response("Invalid OTP", 401)
        
    # Finalize registration
    reg_data = session.get('reg_data')
    desc = session.get('reg_desc')
    
    voter = Voter(
        name=reg_data['name'],
        vid=reg_data['vid'],
        email=reg_data.get('email', ''),
        mobile=reg_data.get('mobile', ''),
        dept=reg_data['dept'],
        descriptor=format_descriptor(desc)
    )
    db.session.add(voter)
    log = SecurityLog(event="REG_SUCCESS", detail=f"Voter {voter.vid} via backend", result="green")
    db.session.add(log)
    db.session.commit()
    
    session.clear()
    return jsonify(success_response({"vid": voter.vid, "qr_text": f"FSV-{voter.vid}-{voter.id}"}, "Registered Successfully"))

@auth_bp.route('/login', methods=['POST'])
def login():
    descriptor = request.json.get('descriptor')
    voter, dist = match_face(descriptor)
    
    if not voter:
        log = SecurityLog(event="AUTH_FAIL", detail=f"Dist: {dist}", result="amber")
        db.session.add(log)
        db.session.commit()
        return error_response("Face not recognized", 401)
        
    if voter.voted:
        log = SecurityLog(event="AUTH_BLOCK_VOTED", detail=voter.vid, result="red")
        db.session.add(log)
        db.session.commit()
        return error_response("Already voted", 403)
        
    otp = generate_otp()
    session['auth_otp'] = otp
    session['auth_voter_id'] = voter.id
    
    if not send_otp(voter.email, None, otp, voter.name):
        return error_response("Failed to send login OTP. Technical issue with messaging service.", 500)
        
    return jsonify(success_response(message="OTP Sent for Login"))

@auth_bp.route('/verify-login-otp', methods=['POST'])
def verify_login_otp():
    entered = request.json.get('otp')
    stored = session.get('auth_otp')
    
    if not stored or not verify_otp(stored, entered):
        return error_response("Invalid OTP", 401)
        
    voter_id = session.get('auth_voter_id')
    voter = Voter.query.get(voter_id)
    
    log = SecurityLog(event="LOGIN_SUCCESS", detail=voter.vid, result="green")
    db.session.add(log)
    db.session.commit()
    
    # Issue secure JWT for the Voter session
    token = generate_token(voter.id, role="voter")
    
    return jsonify(success_response({
        "voter_id": voter.id, 
        "vid": voter.vid,
        "token": token
    }))

# --- Standalone OTP Proxy Endpoints for LocalStorage Frontend ---

# In-memory store for OTPs since frontend doesn't use cookies properly with CORS
OTP_STORE = {}

@auth_bp.route('/request-otp', methods=['POST'])
def request_otp():
    email = request.json.get('email')
    if not email:
        return error_response("Email address required", 400)
    
    otp = generate_otp()
    OTP_STORE[email] = otp
    if not send_otp(email, None, otp, "Voter"):
        return error_response("Service Error: Unable to deliver OTP. Try again later.", 500)
    
    return jsonify(success_response(message="OTP Sent successfully to Email"))

@auth_bp.route('/validate-otp', methods=['POST'])
def validate_otp():
    email = request.json.get('email')
    entered = request.json.get('otp')
    face_dist = request.json.get('face_dist', 0.0)
    geo_fail = request.json.get('geo_fail', False)
    otp_fails = request.json.get('otp_fails', 0)
    
    if not email or not entered:
        return error_response("Email and OTP required", 400)
        
    stored = OTP_STORE.get(email)
    
    from backend.services.fraud_service import calculate_risk_score
    calculate_risk_score(email, face_dist=float(face_dist), geo_fail=bool(geo_fail), otp_fails=int(otp_fails))
    
    if not stored or not verify_otp(stored, entered):
        return error_response("Invalid OTP", 401)
        
    # Clear the OTP after successful use
    del OTP_STORE[email]
    return jsonify(success_response(message="OTP Verified"))
