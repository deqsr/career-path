from fastapi import Depends

from app.core.security import current_user_id
from app.db.session import get_session

UserId = Depends(current_user_id)
DBSession = Depends(get_session)
