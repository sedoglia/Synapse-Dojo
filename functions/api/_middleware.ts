import { catchErrors } from '../../server/apiErrors';

/** Every /api/ request passes here: the text of an unexpected error is kept (server/apiErrors.ts). */
export const onRequest = catchErrors;
