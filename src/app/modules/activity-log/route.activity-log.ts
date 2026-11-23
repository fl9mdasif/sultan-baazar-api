import express from 'express';
import authorize from '../../middlewares/authorize';
import { activityLogControllers } from './controller.activity-log';
const router = express.Router();
router.get('/', authorize('viewActivityLogs'), activityLogControllers.list);
export const activityLogRoutes = router;
