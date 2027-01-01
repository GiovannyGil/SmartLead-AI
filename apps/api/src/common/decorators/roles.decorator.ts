import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '@smartlead/shared-constants';

export const ROLES_KEY = 'roles';

/** Restringe el acceso a los roles indicados. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
