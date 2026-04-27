import random
import os
from cryptography.fernet import Fernet

def generate_otp(length=6):
    """Generate a random numeric OTP."""
    digits = "0123456789"
    return "".join(random.choice(digits) for _ in range(length))

def verify_otp(stored, entered):
    """Constant-time comparison for OTP validation."""
    import secrets
    return secrets.compare_digest(str(stored), str(entered))

def send_otp(email, mobile, otp, name="Voter"):
    """Orchestrate sending OTP via Email using SMTP."""
    sent = False
    
    # Try sending via Gmail SMTP
    if email:
        import smtplib
        from email.message import EmailMessage
        try:
            msg = EmailMessage()
            msg.set_content(f"Hello {name},\n\nYour authentication code for FaceSecureVote is: {otp}\n\nDo not share this code with anyone.")
            msg['Subject'] = "Your FaceSecureVote Security Code"
            msg['From'] = os.getenv('SMTP_USER', 'vote@facesecure.local')
            msg['To'] = email
            
            # Connect to SMTP server
            smtp_host = os.getenv('SMTP_HOST', 'smtp.gmail.com')
            smtp_port = int(os.getenv('SMTP_PORT', 587))
            smtp_user = os.getenv('SMTP_USER')
            smtp_pass = os.getenv('SMTP_PASS')
            
            if smtp_user and smtp_pass:
                server = smtplib.SMTP(smtp_host, smtp_port)
                server.starttls()
                server.login(smtp_user, smtp_pass)
                server.send_message(msg)
                server.quit()
                sent = True
                print(f"Successfully sent OTP to {email}")
            else:
                print("SMTP_USER or SMTP_PASS not found in environment, falling back to console.")
        except Exception as e:
            print(f"SMTP Delivery Error: {e}")
            return False # Return False specifically on SMTP failure
            
    if not sent:
        # Fallback for local development
        print(f"\n{'='*40}")
        print(f"DEVELOPMENT OTP FOR {name} ({email or mobile}):")
        print(f"OTP CODE: {otp}")
        print(f"{'='*40}\n")
        
    return True
