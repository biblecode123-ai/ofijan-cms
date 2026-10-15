import fs from "fs";
import path from "path";

class AdminTokenStore {
  private cachePath: string;
  private inMemoryToken: string = "";

  constructor() {
    this.cachePath = path.join(process.cwd(), ".admin-token-cache.json");
    this.loadFromDisk();
  }

  private loadFromDisk() {
    try {
      if (fs.existsSync(this.cachePath)) {
        const raw = fs.readFileSync(this.cachePath, "utf-8");
        const parsed = JSON.parse(raw);
        if (parsed?.token) {
          this.inMemoryToken = parsed.token;
        }
      }
    } catch {
      // ignore
    }
  }

  public setToken(token: string) {
    if (!token) return;
    const cleanToken = token.replace(/^Bearer\s+/i, "").trim();
    if (cleanToken.length < 10) return;
    this.inMemoryToken = cleanToken;
    try {
      fs.writeFileSync(
        this.cachePath,
        JSON.stringify({ token: cleanToken, updated_at: new Date().toISOString() }, null, 2),
        "utf-8"
      );
    } catch {
      // non-fatal
    }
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
