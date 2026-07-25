declare module 'pdf-parse' {
  interface PDFParseResult {
    text: string;
    numpages: number;
    numrender: number;
    info: {
      Title?: string;
      Author?: string;
      Subject?: string;
      Keywords?: string;
      Creator?: string;
      Producer?: string;
      CreationDate?: string;
      ModDate?: string;
      [key: string]: any;
    };
    metadata: Record<string, any>;
    version: string;
  }

  interface PDFParseOptions {
    data: Buffer;
    [key: string]: any;
  }

  export class PDFParse {
    constructor(options: PDFParseOptions);
    getText(): Promise<{ text: string }>;
    getInfo(): Promise<{
      total: number;
      info: {
        Title?: string;
        Author?: string;
        Subject?: string;
        [key: string]: any;
      };
    }>;
  }

  export default function pdfParse(
    dataBuffer: Buffer,
    options?: Partial<PDFParseOptions>
  ): Promise<PDFParseResult>;
}
