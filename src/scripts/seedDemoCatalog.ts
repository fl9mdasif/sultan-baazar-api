import mongoose from 'mongoose';
import config from '../app/config';
import { Category } from '../app/modules/category/model.category';
import { Product } from '../app/modules/product/model.product';

const DEMO_CATALOG = [
  { name: 'মধু', slug: 'modhu', description: 'খাঁটি প্রাকৃতিক মধু', thumbnail: '/images/jar_opening.png', product: { name: 'খাঁটি সরিষা ফুলের মধু', slug: 'khati-sorisha-phuler-modhu', sku: 'HONEY-MUSTARD-500G', price: 650, stock: 40, variant: '500g' } },
  { name: 'খেজুরের গুড়', slug: 'khejurer-gur', description: 'শীতের খাঁটি খেজুরের গুড়', thumbnail: '/images/all-products.png', product: { name: 'খাঁটি খেজুরের ঝোলা গুড়', slug: 'khati-khejurer-jhola-gur', sku: 'DATE-MOLASSES-500G', price: 320, stock: 35, variant: '500g' } },
  { name: 'তেল', slug: 'oil', description: 'রান্নার জন্য বিশুদ্ধ প্রাকৃতিক তেল', thumbnail: '/images/Dipping-Sauces-cover.png', product: { name: 'কোল্ড-প্রেসড সরিষার তেল', slug: 'cold-pressed-sorishar-tel', sku: 'OIL-MUSTARD-500ML', price: 280, stock: 50, variant: '500ml' } },
  { name: 'ঘি', slug: 'ghi', description: 'বিশুদ্ধ গরুর দুধের ঘি', thumbnail: '/images/jar_opening.png', product: { name: 'দেশি গরুর খাঁটি ঘি', slug: 'deshi-gorur-khati-ghi', sku: 'GHEE-COW-250G', price: 780, stock: 25, variant: '250g' } },
  { name: 'বাদাম', slug: 'nuts', description: 'পুষ্টিকর ও তাজা বাদাম', thumbnail: '/images/all-products.png', product: { name: 'প্রিমিয়াম কাজুবাদাম', slug: 'premium-kajubadam', sku: 'NUTS-CASHEW-250G', price: 550, stock: 30, variant: '250g' } },
] as const;

const seedDemoCatalog = async () => {
  await mongoose.connect(config.database_url as string, { serverSelectionTimeoutMS: 10_000 });
  for (const entry of DEMO_CATALOG) {
    const category = await Category.findOneAndUpdate(
      { slug: entry.slug },
      { $set: { name: entry.name, slug: entry.slug, description: entry.description, thumbnail: entry.thumbnail, isActive: true } },
      { upsert: true, new: true, runValidators: true },
    );
    await Product.findOneAndUpdate(
      { slug: entry.product.slug },
      {
        $set: {
          name: entry.product.name,
          slug: entry.product.slug,
          description: entry.description,
          category: category._id,
          tags: [entry.slug, entry.name],
          thumbnail: entry.thumbnail,
          gallery: [entry.thumbnail],
          status: 'active',
          isFeatured: true,
          variants: [{ name: entry.product.variant, sku: entry.product.sku, price: entry.product.price, stock: entry.product.stock, images: [entry.thumbnail], isAvailable: true }],
        },
      },
      { upsert: true, new: true, runValidators: true },
    );
  }
  await mongoose.disconnect();
};

seedDemoCatalog().then(() => console.log('Demo catalog seeded')).catch(async (error) => {
  console.error('Demo catalog seeding failed');
  console.error(error instanceof Error ? error.message : 'Unknown seeding error');
  await mongoose.disconnect();
  process.exitCode = 1;
});
