const DEFAULT_PREFERENCES = Object.freeze({
  emailOrders: true,
  emailPromos: false,
  savePaymentHints: false,
});

export function presentUser(row) {
  if (!row) return row;
  const preferences = {
    ...DEFAULT_PREFERENCES,
    ...(row.preferences && typeof row.preferences === 'object' ? row.preferences : {}),
  };
  const hasPassword =
    row.has_password == null
      ? row.password_hash != null
      : Boolean(row.has_password);

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    phone: row.phone || '',
    avatarUrl: row.avatar_url || null,
    preferences,
    authProvider: row.auth_provider || 'local',
    hasGoogle: Boolean(row.google_sub),
    hasPassword,
    createdAt: row.created_at || undefined,
    updatedAt: row.updated_at || undefined,
  };
}

export { DEFAULT_PREFERENCES };
