export interface ActivityLogDTO {
    id: string;
    orgId?: string;
    actorUserId?: string;
    actorUser?: {
        firstName: string;
        lastName: string;
        role?: {
            name: string;
            slug?: string;
        }
    };
    targetUserId?: string;
    roleId?: string;
    action: string;
    resource: string;
    description: string;
    status: 'SUCCESS' | 'FAILED' | string;
    createdAt: string;
}
