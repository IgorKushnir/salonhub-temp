export interface PageParams {
  page: number;
  page_size: number;
}

/** Includes the start, excludes the end. */
export interface Period {
  start: Date;
  end: Date;
}
