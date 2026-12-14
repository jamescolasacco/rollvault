import { v5 as uuidv5 } from "uuid";

export const FREE_TIER_PHOTO_LIMIT = 1000;
export const MAX_ORDER_INDEX = 2_147_483_647;
// Empty digital collections bind to the first successfully saved upload batch.
export const AWAITING_FIRST_BATCH = "awaiting-first-batch";
export const UPLOAD_ID = /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;

// The same file may arrive via a staged batch, a late claim or a direct
// retry. All three must address the same frame within the destination roll.
export function photoUploadId(rollId: string, uploadId: string) {
  return uuidv5(`rollvault:${rollId}:${uploadId.toLowerCase()}`, uuidv5.URL);
}
