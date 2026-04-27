from flask import Blueprint, request, jsonify
from backend.services.face_service import match_face, check_duplicate_face, extract_descriptor
from backend.utils.helpers import success_response, error_response

face_bp = Blueprint('face', __name__)

@face_bp.route('/extract', methods=['POST'])
def extract():
    """Stub to extract descriptor from actual image bytes on server if face-api fails."""
    if 'image' not in request.files:
        return error_response("No image file", 400)
        
    image_file = request.files['image']
    desc = extract_descriptor(image_file)
    if not desc:
        return error_response("No faces found", 400)
    return jsonify(success_response({"descriptor": desc}))

@face_bp.route('/match', methods=['POST'])
def match():
    descriptor = request.json.get('descriptor')
    voter, dist = match_face(descriptor)
    if voter:
        return jsonify(success_response({"voter_id": voter.id, "dist": dist}))
    return error_response("No match", 404)

@face_bp.route('/check-duplicate', methods=['POST'])
def dup_check():
    descriptor = request.json.get('descriptor')
    is_dup = check_duplicate_face(descriptor)
    return jsonify(success_response({"is_duplicate": is_dup}))
