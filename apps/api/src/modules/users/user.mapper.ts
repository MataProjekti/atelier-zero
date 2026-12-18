import type { BusinessAccount, Prisma } from '@prisma/client';
import type { BusinessAccountDto } from '@atelier-zero/shared-types';
import { iso, toNumber } from '../../common/utils/helpers';

type AccountWithUser = BusinessAccount & {
  user?: { id: string; email: string; name: string | null; role: 'CUSTOMER' | 'B2B' | 'ADMIN' } | null;
};

export function toBusinessAccountDto(account: AccountWithUser): BusinessAccountDto {
  return {
    id: account.id,
    userId: account.userId,
    companyName: account.companyName,
    vatNumber: account.vatNumber,
    contactName: account.contactName,
    phone: account.phone,
    approvalStatus: account.approvalStatus,
    discountRate: toNumber(account.discountRate),
    priceList: account.priceList,
    reviewedAt: iso(account.reviewedAt),
    createdAt: iso(account.createdAt) || new Date().toISOString(),
    user: account.user
      ? { id: account.user.id, email: account.user.email, name: account.user.name, role: account.user.role }
      : undefined,
  };
}

export const userPublicSelect = {
  id: true,
  email: true,
  name: true,
  phone: true,
  role: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;
