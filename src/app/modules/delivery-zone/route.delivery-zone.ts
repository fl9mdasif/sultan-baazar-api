import express from 'express';
import authorize from '../../middlewares/authorize';
import validateRequest from '../../middlewares/validateRequest';
import { deliveryZoneControllers } from './controller.delivery-zone';
import { deliveryZoneValidations } from './validation.delivery-zone';

const router = express.Router();

router.get('/', deliveryZoneControllers.getDeliveryZones);
router.get('/admin', authorize('manageDeliveryZones'), deliveryZoneControllers.getDeliveryZones);
router.post('/', authorize('manageDeliveryZones'), validateRequest(deliveryZoneValidations.createDeliveryZoneValidationSchema), deliveryZoneControllers.createDeliveryZone);
router.patch('/:zoneId', authorize('manageDeliveryZones'), validateRequest(deliveryZoneValidations.updateDeliveryZoneValidationSchema), deliveryZoneControllers.updateDeliveryZone);
router.delete('/:zoneId', authorize('manageDeliveryZones'), deliveryZoneControllers.deleteDeliveryZone);

export const deliveryZoneRoutes = router;
