import { Router } from 'express';
import { authRoute } from '../modules/auth/route.auth';
import { categoryRoutes } from '../modules/category/router.category';
import { productRoutes } from '../modules/product/router.product';
import { orderRoutes } from '../modules/order/route.order';
import { userRoutes } from '../modules/user/route.user';
import { cartRoutes } from '../modules/cart/route.cart';
import { authRateLimit } from '../middlewares/authRateLimit';
import { ImageUploads } from '../modules/upload/route.upload';
import { deliveryZoneRoutes } from '../modules/delivery-zone/route.delivery-zone';
import { promotionRoutes } from '../modules/promotion/route.promotion';
import { activityLogRoutes } from '../modules/activity-log/route.activity-log';

const router = Router();

const moduleRoute = [
  {
    path: '/auth',
    route: authRoute,
  },
  {
    path: '/categories',
    route: categoryRoutes,
  },
  {
    path: '/products',
    route: productRoutes,
  },
  {
    path: '/orders',
    route: orderRoutes,
  },
  {
    path: '/users',
    route: userRoutes,
  },
  {
    path: '/carts',
    route: cartRoutes,
  },
  {
    path: '/uploads',
    route: ImageUploads,
  },
  {
    path: '/delivery-zones',
    route: deliveryZoneRoutes,
  },
  {
    path: '/promotions',
    route: promotionRoutes,
  },
  {
    path: '/activity-logs',
    route: activityLogRoutes,
  },
];

moduleRoute.forEach((routeObj) => {
  if (routeObj.path === '/auth') {
    router.use(routeObj.path, authRateLimit, routeObj.route);
    return;
  }
  router.use(routeObj.path, routeObj.route);
});

export default router;
