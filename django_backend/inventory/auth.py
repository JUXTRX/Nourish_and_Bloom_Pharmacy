"""Stateless Firebase ID token and primary admin verification for Django API views."""
import json
from functools import wraps
from pathlib import Path

import firebase_admin
from django.conf import settings
from django.http import JsonResponse
from firebase_admin import auth as fb_auth

PRIMARY_ADMIN_EMAIL = 'nwangeci016@gmail.com'


def _get_firebase_app():
    if firebase_admin._apps:
        return firebase_admin.get_app()

    config_path = Path(settings.REPO_ROOT) / 'firebase-applet-config.json'
    options = None
    if config_path.exists():
        data = json.loads(config_path.read_text(encoding='utf-8'))
        project_id = data.get('projectId')
        if project_id and project_id != 'remixed-project-id':
            options = {'projectId': project_id}

    return firebase_admin.initialize_app(options=options)


def _extract_decoded_token(request):
    header = request.headers.get('Authorization', '')
    if not header.startswith('Bearer '):
        return None, JsonResponse(
            {'error': 'Missing Authorization Bearer token.'}, status=401
        )
    token = header[7:].strip()
    if not token:
        return None, JsonResponse({'error': 'Empty ID token.'}, status=401)
    try:
        app = _get_firebase_app()
        decoded = fb_auth.verify_id_token(token, app=app)
        return decoded, None
    except Exception:
        return None, JsonResponse(
            {'error': 'Invalid or expired authentication token.'}, status=401
        )


def require_firebase_user(view_func):
    @wraps(view_func)
    def _wrapped(request, *args, **kwargs):
        decoded, err_resp = _extract_decoded_token(request)
        if err_resp is not None:
            return err_resp
        request.firebase_user = decoded
        return view_func(request, *args, **kwargs)

    return _wrapped


def require_admin(view_func):
    @wraps(view_func)
    def _wrapped(request, *args, **kwargs):
        decoded, err_resp = _extract_decoded_token(request)
        if err_resp is not None:
            return err_resp

        email = decoded.get('email')
        verified = decoded.get('email_verified') is True
        if email != PRIMARY_ADMIN_EMAIL or not verified:
            return JsonResponse(
                {'error': 'Administrator privileges required.'}, status=403
            )

        request.firebase_user = decoded
        return view_func(request, *args, **kwargs)

    return _wrapped
