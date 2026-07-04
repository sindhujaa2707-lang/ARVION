"""Role-based access control for Arvion."""
from app.models.authority import AuthorityUserRole

# Simplified roles for RBAC: admin (full), analyst (read + investigations), viewer (read only)
RBAC_ROLE_ADMIN = "admin"
RBAC_ROLE_ANALYST = "analyst"
RBAC_ROLE_VIEWER = "viewer"

# Actions that can be permission-checked
ACTION_CREATE_INVESTIGATION = "create_investigation"
ACTION_RESOLVE_INCIDENT = "resolve_incident"
ACTION_EDIT_PROJECT = "edit_project"
ACTION_CLOSE_INVESTIGATION = "close_investigation"
ACTION_UPDATE_INVESTIGATION = "update_investigation"
ACTION_READ = "read"

# Role -> set of allowed actions
_ROLE_ACTIONS = {
    RBAC_ROLE_ADMIN: {
        ACTION_READ,
        ACTION_CREATE_INVESTIGATION,
        ACTION_RESOLVE_INCIDENT,
        ACTION_EDIT_PROJECT,
        ACTION_CLOSE_INVESTIGATION,
        ACTION_UPDATE_INVESTIGATION,
    },
    RBAC_ROLE_ANALYST: {
        ACTION_READ,
        ACTION_CREATE_INVESTIGATION,
        ACTION_UPDATE_INVESTIGATION,
        ACTION_CLOSE_INVESTIGATION,
        ACTION_RESOLVE_INCIDENT,
        ACTION_EDIT_PROJECT,
    },
    RBAC_ROLE_VIEWER: {ACTION_READ},
}


def authority_role_to_rbac(role: AuthorityUserRole) -> str:
    """Map AuthorityUserRole to RBAC role."""
    if role == AuthorityUserRole.ADMIN:
        return RBAC_ROLE_ADMIN
    if role in (AuthorityUserRole.MONITORING_OFFICER, AuthorityUserRole.DEPARTMENT_HEAD):
        return RBAC_ROLE_ANALYST
    return RBAC_ROLE_VIEWER


def can_access(user_role: str, action: str) -> bool:
    """
    Check if a role is allowed to perform an action.
    user_role: one of admin, analyst, viewer (or pass AuthorityUserRole and we map it).
    action: e.g. create_investigation, resolve_incident, edit_project.
    """
    if hasattr(user_role, "value"):
        user_role = authority_role_to_rbac(user_role)
    allowed = _ROLE_ACTIONS.get(user_role, _ROLE_ACTIONS[RBAC_ROLE_VIEWER])
    return action in allowed
