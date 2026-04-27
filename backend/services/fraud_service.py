from backend.database.models import db, SecurityLog

def calculate_risk_score(voter_vid, face_dist=0.0, geo_fail=False, otp_fails=0):
    """
    Calculate a synthetic 0-100 Fraud Risk Score.
    - face_dist: Euclidean distance float (e.g. 0.45 is good, > 0.6 is bad)
    - geo_fail: Boolean if GPS geofencing failed
    - otp_fails: Integer count of incorrect OTP attempts
    """
    score = 0
    anomalies = []

    # 1. Face Distance Metric (Weight: 40%)
    if face_dist > 0.58:
        score += 40
        anomalies.append("FACE_MISMATCH_SEVERE")
    elif face_dist > 0.48:
        score += 20
        anomalies.append("FACE_MISMATCH_MODERATE")

    # 2. Geo-Location Metric (Weight: 35%)
    if geo_fail:
        score += 35
        anomalies.append("GEO_FENCING_VIOLATION")

    # 3. OTP Failure Metric (Weight: 25%)
    if otp_fails >= 3:
        score += 25
        anomalies.append("OTP_BRUTE_FORCE")
    elif otp_fails > 0:
        score += min(25, 10 * otp_fails)
        anomalies.append(f"OTP_FAIL_SUSPICIOUS_X{otp_fails}")

    # Cap score at 100
    score = min(score, 100)

    # Determine Result Band
    if score >= 75:
        result = "red"
        event = "FRAUD_HIGH_RISK"
    elif score >= 40:
        result = "amber"
        event = "FRAUD_MEDIUM_RISK"
    else:
        result = "green"
        event = "AUTH_LOW_RISK"

    # Only log significant anomalies to the security ledger
    if score >= 40:
        anomaly_str = " | ".join(anomalies)
        log = SecurityLog(
            event=event,
            detail=f"Voter {voter_vid} flagged during authentication. Score: {score}",
            result=result,
            risk_score=score,
            anomaly_type=anomaly_str
        )
        db.session.add(log)
        db.session.commit()

    return score, anomalies
