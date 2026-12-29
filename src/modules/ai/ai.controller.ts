import type { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync.js';
import { sendResponse } from '../../utils/sendResponse.js';
import { AiService } from './ai.service.js';

export const AiController = {
  chat: catchAsync(async (req: Request, res: Response) => {
    const data = await AiService.chatWithAssistant(req.body.message, req.body.history);
    sendResponse(res, {
      statusCode: 200,
      success: true,
      message: 'Assistant response generated',
      data,
    });
  }),
};
