# QA checklist: password and invite recovery

Manual scenarios to verify after changes to auth flows.

## Prerequisites

- API running with mail or inspect network responses for `forgot-password` / `verify-otp` / `reset-password`.
- Optional: set `ALLOW_FORGOT_PASSWORD_FOR_INVITED=false` on the API to confirm invited users receive the invited-account error on forgot-password.

## Scenarios

1. **Active user — forgot password**  
   From `/login`, Forgot Password → enter email → receive OTP → verify → set new password → **Password Updated** → **Go to Login** lands on `/login`.

2. **Admin login — return path**  
   From `/admin/login`, Forgot Password → complete OTP reset → **Go to Login** lands on `/admin/login`.

3. **Invited user — forgot password (default API)**  
   User status `INVITED`, knows email: `/login` → Forgot Password → OTP → reset → user becomes **ACTIVE** and can log in.

4. **Expired invite link — self-service**  
   Open `/set-password/<expired-or-invalid-token>` (or wait until invite expires) → see **Reset password with email code** → complete forgot-password flow → can log in (if API allows invited forgot-password).

5. **Verification step — refresh**  
   After requesting a code, on `/verification` refresh the page → email should still be available (session storage) and Verify still works.

6. **Verification step — direct URL**  
   Open `/verification` with no prior step → see message and **Request verification code** / **Back to Login** (no silent failure).

7. **Reset step — direct URL**  
   Open `/reset-password` with no token → redirect to `/forget-password`.

8. **Optional API flag**  
   With `ALLOW_FORGOT_PASSWORD_FOR_INVITED=false`, forgot-password for an **INVITED** email returns the backend error; with `true` (default), OTP flow works as in (3).
