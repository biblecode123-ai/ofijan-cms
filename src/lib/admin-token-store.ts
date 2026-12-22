class AdminTokenStore {
  // This is an in-process cache only. Never persist a user's bearer token to
  // disk: the proxy receives tokens for students, teachers and administrators.
  private inMemoryToken = "";

  public setToken(token: string) {
    if (!token) return;
    const cleanToken = token.replace(/^Bearer\\s+/i, "").trim();
    if (cleanToken.length < 10) return;
    this.inMemoryToken = cleanToken;
  }

  public getToken(): string {
    return (
      this.inMemoryToken ||
      process.env.ADMIN_API_TOKEN ||
      process.env.LARAVEL_API_TOKEN ||
      ""
    );
  }

  public getAuthHeader(): string {
    const token = this.getToken();
    return token ? `Bearer ${token}` : "";
  }
}

export const adminTokenStore = new AdminTokenStore();
