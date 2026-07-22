// In-memory storage for AI import documents
// In production, this should be replaced with a proper database
class AIImportStorage {
  private documents = new Map<number, any>();

  set(id: number, document: any): void {
    this.documents.set(id, document);
  }

  get(id: number): any | undefined {
    return this.documents.get(id);
  }

  has(id: number): boolean {
    return this.documents.has(id);
  }

  delete(id: number): boolean {
    return this.documents.delete(id);
  }

  getAll(): any[] {
    return Array.from(this.documents.values());
  }

  clear(): void {
    this.documents.clear();
  }
}

// Export singleton instance
export const aiImportStorage = new AIImportStorage();
