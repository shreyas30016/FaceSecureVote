from flask import Blueprint, request, jsonify
from backend.database.models import db, Voter, Candidate, SecurityLog, Blockchain, Admin
from backend.utils.security import token_required, admin_required, check_password, generate_token
from backend.utils.helpers import success_response

admin_bp = Blueprint('admin', __name__)

@admin_bp.route('/login', methods=['POST'])
def admin_login():
    data = request.json
    username = data.get('username')
    password = data.get('password')
    
    # Fallback to legacy PIN temporarily if frontend isn't updated
    if data.get('pin') and not username:
        import os
        if data.get('pin') == os.getenv('ADMIN_PIN', '1234'):
            # Generate a temporary admin token for legacy frontend
            token = generate_token(0, role="admin")
            return jsonify(success_response({"token": token}, message="Legacy Admin Authenticated"))
        return jsonify({"status": "error", "message": "Invalid Admin PIN"}), 401

    admin = Admin.query.filter_by(username=username).first()
    if not admin or not check_password(password, admin.password_hash):
        log = SecurityLog(event="ADMIN_LOGIN_FAIL", detail=f"Failed login attempt for {username}", result="red")
        db.session.add(log)
        db.session.commit()
        return jsonify({"status": "error", "message": "Invalid Admin Credentials"}), 401
        
    token = generate_token(admin.id, role="admin")
    return jsonify(success_response({"token": token}, message="Admin Authenticated"))

@admin_bp.route('/stats', methods=['GET'])
@token_required
@admin_required
def get_stats():
    total_v = Voter.query.count()
    voted_v = Voter.query.filter_by(voted=True).count()
    turnout = round((voted_v/total_v)*100, 1) if total_v > 0 else 0
    return jsonify(success_response({
        "total_voters": total_v,
        "voted": voted_v,
        "turnout": turnout
    }))

@admin_bp.route('/voters', methods=['GET'])
@token_required
@admin_required
def list_voters():
    voters = Voter.query.all()
    res = []
    for v in voters:
        res.append({
            "vid": v.vid, "name": v.name, "dept": v.dept, "voted": v.voted, 
            "voted_at": v.voted_at.isoformat() if v.voted_at else None
        })
    return jsonify(success_response(res))

@admin_bp.route('/candidates', methods=['POST'])
@token_required
@admin_required
def add_cand():
    data = request.json
    c = Candidate(
        name=data.get('name'), party=data.get('party'),
        bio=data.get('bio'), qualification=data.get('qualification'),
        experience=data.get('experience'), photo_url=data.get('photo_base64')
    )
    db.session.add(c)
    db.session.commit()
    return jsonify(success_response({"id": c.id}, "Candidate added"))

@admin_bp.route('/candidates/<int:c_id>/photo', methods=['PUT'])
@token_required
@admin_required
def update_photo(c_id):
    c = Candidate.query.get_or_404(c_id)
    c.photo_url = request.json.get('photo_base64')
    db.session.commit()
    return jsonify(success_response(message="Photo updated"))

@admin_bp.route('/candidates/<int:c_id>', methods=['DELETE'])
@token_required
@admin_required
def del_cand(c_id):
    c = Candidate.query.get_or_404(c_id)
    db.session.delete(c)
    db.session.commit()
    return jsonify(success_response(message="Candidate removed"))

@admin_bp.route('/blockchain', methods=['GET'])
@token_required
@admin_required
def get_chain():
    chain = Blockchain.query.order_by(Blockchain.id.desc()).limit(20).all()
    res = []
    for b in chain:
        res.append({
            "id": b.id, "timestamp": b.timestamp.isoformat(),
            "data": b.data, "voter": b.voter,
            "prev_hash": b.prev_hash, "hash": b.hash
        })
    return jsonify(success_response(res))

@admin_bp.route('/security', methods=['GET'])
@token_required
@admin_required
def get_logs():
    logs = SecurityLog.query.order_by(SecurityLog.id.desc()).limit(50).all()
    res = []
    for l in logs:
        res.append({
            "id": l.id, "timestamp": l.timestamp.isoformat(),
            "event": l.event, "detail": l.detail,
            "result": l.result, "risk_score": l.risk_score,
            "anomaly_type": l.anomaly_type
        })
    return jsonify(success_response(res))
