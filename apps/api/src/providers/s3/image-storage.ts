/** Where the files of uploaded images are kept. */
export abstract class ImageStorage {
  /** Throws 503 when the file could not be stored, or no storage is configured. */
  public abstract upload(key: string, content: Buffer, content_type: string): Promise<void>;
  /** Never throws: files that could not be removed are only logged. */
  public abstract remove(keys: string[]): Promise<void>;
}
