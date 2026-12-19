type OrderEmailOptions = {
    siteUrl: string;
    // Set only when a brand-new account was just created for a guest customer.
    loginEmail?: string;
    password?: string;
    // The customer's email already belongs to an account that we did not touch.
    hasExistingAccount?: boolean;
};

const esc = (value: unknown) =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

const taka = (value: unknown) => `৳${Number(value ?? 0).toLocaleString('en-US')}`;

const BRAND = '#B5451B';
const FONT = "'Hind Siliguri','Noto Sans Bengali','Segoe UI',Tahoma,Arial,sans-serif";

const button = (href: string, label: string) => `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto;">
        <tr>
            <td align="center" bgcolor="${BRAND}" style="border-radius:999px;">
                <a href="${esc(href)}" target="_blank" style="display:inline-block;padding:14px 32px;font-family:${FONT};font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px;">${esc(label)}</a>
            </td>
        </tr>
    </table>`;

export const createCustomerOrderConfirmationEmail = (order: any, options: OrderEmailOptions) => {
    const { siteUrl, loginEmail, password, hasExistingAccount } = options;
    const firstName = esc(String(order.shippingAddress?.fullName ?? '').trim().split(/\s+/)[0] || 'গ্রাহক');
    const placedAt = new Date(order.createdAt ?? Date.now()).toLocaleDateString('bn-BD', {
        timeZone: 'Asia/Dhaka',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });

    const itemsHtml = (order.items ?? []).map((item: any) => {
        const unit = item.variant?.discountPrice ?? item.variant?.price ?? 0;
        const thumbnail = item.product?.thumbnail;
        return `
            <tr>
                <td width="64" valign="top" style="padding:14px 12px 14px 0;border-bottom:1px solid #f1e6d8;">
                    ${thumbnail
                ? `<img src="${esc(thumbnail)}" alt="" width="56" height="56" style="display:block;width:56px;height:56px;object-fit:cover;border-radius:10px;border:1px solid #f1e6d8;" />`
                : `<div style="width:56px;height:56px;border-radius:10px;background:#fdf6ec;"></div>`}
                </td>
                <td valign="top" style="padding:14px 8px 14px 0;border-bottom:1px solid #f1e6d8;font-family:${FONT};">
                    <div style="font-size:15px;font-weight:700;color:#1f2937;line-height:1.4;">${esc(item.product?.name || 'পণ্য')}</div>
                    <div style="font-size:13px;color:#6b7280;line-height:1.5;">${esc(item.variant?.name)} &middot; ${esc(item.quantity)} &times; ${taka(unit)}</div>
                </td>
                <td align="right" valign="top" style="padding:14px 0;border-bottom:1px solid #f1e6d8;font-family:${FONT};font-size:15px;font-weight:700;color:#1f2937;white-space:nowrap;">${taka(item.totalPrice)}</td>
            </tr>`;
    }).join('');

    const totalRow = (label: string, value: string, strong = false) => `
        <tr>
            <td style="padding:5px 0;font-family:${FONT};font-size:${strong ? 17 : 14}px;font-weight:${strong ? 800 : 400};color:${strong ? '#1f2937' : '#6b7280'};">${label}</td>
            <td align="right" style="padding:5px 0;font-family:${FONT};font-size:${strong ? 19 : 14}px;font-weight:${strong ? 800 : 600};color:${strong ? BRAND : '#1f2937'};">${value}</td>
        </tr>`;

    const accountBox = password && loginEmail
        ? `
        <tr>
            <td style="padding:0 28px 24px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fdf6ec;border:1px solid #f0d9bd;border-radius:14px;">
                    <tr>
                        <td style="padding:18px 20px;font-family:${FONT};">
                            <div style="font-size:15px;font-weight:800;color:${BRAND};margin-bottom:4px;">আপনার লগইন তথ্য</div>
                            <div style="font-size:13px;color:#6b7280;line-height:1.6;margin-bottom:12px;">আপনার জন্য একটি অ্যাকাউন্ট খোলা হয়েছে। লগইন করে অর্ডারের অবস্থা দেখুন ও পরের বার দ্রুত অর্ডার করুন।</div>
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;border-radius:10px;">
                                <tr>
                                    <td style="padding:10px 14px;font-family:${FONT};font-size:12px;color:#6b7280;border-bottom:1px solid #f1e6d8;">ইমেইল
                                        <div style="font-size:15px;font-weight:700;color:#1f2937;word-break:break-all;">${esc(loginEmail)}</div>
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding:10px 14px;font-family:${FONT};font-size:12px;color:#6b7280;">পাসওয়ার্ড
                                        <div style="font-size:18px;font-weight:800;color:#1f2937;letter-spacing:1px;font-family:Consolas,'Courier New',monospace;">${esc(password)}</div>
                                    </td>
                                </tr>
                            </table>
                            <div style="font-size:12px;color:#6b7280;line-height:1.6;margin-top:10px;">নিরাপত্তার জন্য লগইনের পর প্রোফাইল থেকে পাসওয়ার্ড বদলে নিন এবং এই ইমেইল কাউকে দেখাবেন না।</div>
                        </td>
                    </tr>
                </table>
                <div style="height:14px;line-height:14px;">&nbsp;</div>
                ${button(`${siteUrl}/login`, 'লগইন করুন')}
            </td>
        </tr>`
        : hasExistingAccount
            ? `
        <tr>
            <td style="padding:0 28px 24px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fdf6ec;border:1px solid #f0d9bd;border-radius:14px;">
                    <tr>
                        <td style="padding:16px 20px;font-family:${FONT};font-size:13px;color:#4b5563;line-height:1.7;">এই ইমেইল দিয়ে সুলতান বাজারে আপনার আগে থেকেই একটি অ্যাকাউন্ট আছে। আপনার নিরাপত্তার জন্য আমরা সেটিতে কোনো পরিবর্তন করিনি। আপনার পাসওয়ার্ড দিয়ে লগইন করে অর্ডারগুলো দেখতে পারবেন।</td>
                    </tr>
                </table>
                <div style="height:14px;line-height:14px;">&nbsp;</div>
                ${button(`${siteUrl}/login`, 'লগইন করুন')}
            </td>
        </tr>`
            : `
        <tr>
            <td style="padding:0 28px 24px;">${button(`${siteUrl}/dashboard/user/orders`, 'অর্ডার দেখুন')}</td>
        </tr>`;

    const addr = order.shippingAddress ?? {};
    const hasDiscount = Number(order.discount ?? 0) > 0;

    return `<!DOCTYPE html>
<html lang="bn">
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light" />
    <title>অর্ডার নিশ্চিত হয়েছে #${esc(order.orderNumber)}</title>
    <style>
        @media only screen and (max-width: 480px) {
            .card-pad { padding-left: 18px !important; padding-right: 18px !important; }
            .meta-cell { display: block !important; width: 100% !important; padding-bottom: 10px !important; }
            .outer-pad { padding: 12px 8px !important; }
        }
    </style>
</head>
<body style="margin:0;padding:0;background:#fdf6ec;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#fdf6ec;">আপনার অর্ডার #${esc(order.orderNumber)} পেয়েছি। মোট ${taka(order.totalAmount)}, ক্যাশ অন ডেলিভারি।</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#fdf6ec" style="background:#fdf6ec;">
        <tr>
            <td align="center" class="outer-pad" style="padding:24px 12px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #f0e2cf;">
                    <tr>
                        <td align="center" style="padding:24px 28px 8px;">
                            <img src="${esc(siteUrl)}/assets/logo-email.png" alt="সুলতান বাজার" width="150" style="display:block;width:150px;max-width:60%;height:auto;border:0;" />
                        </td>
                    </tr>
                    <tr>
                        <td class="card-pad" align="center" style="padding:12px 28px 24px;font-family:${FONT};">
                            <div style="font-size:24px;font-weight:800;color:#1f2937;line-height:1.35;">ধন্যবাদ, ${firstName}!</div>
                            <div style="font-size:15px;color:#4b5563;line-height:1.7;margin-top:6px;">আপনার অর্ডারটি আমরা পেয়েছি। শীঘ্রই আপনার সাথে যোগাযোগ করে নিশ্চিত করা হবে।</div>
                        </td>
                    </tr>
                    <tr>
                        <td class="card-pad" style="padding:0 28px 20px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fdf6ec;border-radius:12px;">
                                <tr>
                                    <td class="meta-cell" style="padding:14px 16px;font-family:${FONT};font-size:12px;color:#6b7280;">অর্ডার নম্বর<div style="font-size:16px;font-weight:800;color:${BRAND};">#${esc(order.orderNumber)}</div></td>
                                    <td class="meta-cell" style="padding:14px 16px;font-family:${FONT};font-size:12px;color:#6b7280;">তারিখ<div style="font-size:14px;font-weight:700;color:#1f2937;">${esc(placedAt)}</div></td>
                                    <td class="meta-cell" style="padding:14px 16px;font-family:${FONT};font-size:12px;color:#6b7280;">পেমেন্ট<div style="font-size:14px;font-weight:700;color:#1f2937;">ক্যাশ অন ডেলিভারি</div></td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    ${accountBox.replace('<td style="padding:0 28px 24px;">', '<td class="card-pad" style="padding:0 28px 24px;">')}
                    <tr>
                        <td class="card-pad" style="padding:0 28px 8px;font-family:${FONT};">
                            <div style="font-size:16px;font-weight:800;color:#1f2937;padding-bottom:4px;">অর্ডারের বিবরণ</div>
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${itemsHtml}</table>
                        </td>
                    </tr>
                    <tr>
                        <td class="card-pad" style="padding:8px 28px 20px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                                ${totalRow('সাবটোটাল', taka(order.subtotal))}
                                ${hasDiscount ? totalRow('ছাড়', `-${taka(order.discount)}`) : ''}
                                ${totalRow('ডেলিভারি চার্জ', Number(order.shippingCharge ?? 0) === 0 ? 'ফ্রি' : taka(order.shippingCharge))}
                                <tr><td colspan="2" style="border-top:2px solid #f0d9bd;font-size:0;line-height:0;height:8px;">&nbsp;</td></tr>
                                ${totalRow('সর্বমোট', taka(order.totalAmount), true)}
                            </table>
                        </td>
                    </tr>
                    <tr>
                        <td class="card-pad" style="padding:0 28px 24px;">
                            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #f1e6d8;border-radius:12px;">
                                <tr>
                                    <td style="padding:14px 16px;font-family:${FONT};font-size:14px;color:#374151;line-height:1.7;">
                                        <div style="font-size:12px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px;">ডেলিভারির ঠিকানা</div>
                                        <strong>${esc(addr.fullName)}</strong><br />
                                        ${esc(addr.address)}, ${esc(addr.city)}, ${esc(addr.district)}<br />
                                        ফোন: ${esc(addr.phone)}
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    ${password || hasExistingAccount ? `
                    <tr>
                        <td class="card-pad" style="padding:0 28px 24px;">${button(`${siteUrl}/dashboard/user/orders`, 'অর্ডার দেখুন')}</td>
                    </tr>` : ''}
                    <tr>
                        <td class="card-pad" align="center" style="padding:18px 28px 26px;border-top:1px solid #f1e6d8;font-family:${FONT};font-size:13px;color:#6b7280;line-height:1.7;">
                            কোনো প্রশ্ন থাকলে কল বা WhatsApp করুন: <a href="tel:+8801746818461" style="color:${BRAND};font-weight:700;text-decoration:none;white-space:nowrap;">+880 1746-818461</a><br />
                            &copy; ${new Date().getFullYear()} সুলতান বাজার। সর্বস্বত্ব সংরক্ষিত।
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>`;
};

export const createUserOrderShippedEmail = (order: any) => {
    return `
        <!DOCTYPE html>
        <html>
        <head>
            <style>
                body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; }
                .container { max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px; }
                .header { background-color: #16a34a; color: white; padding: 20px; text-align: center; border-radius: 10px 10px 0 0; }
                .content { padding: 20px; }
                .footer { text-align: center; padding: 20px; font-size: 12px; color: #777; }
                .btn { display: inline-block; padding: 10px 20px; background-color: #16a34a; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>Your Order is Shipped!</h1>
                </div>
                <div class="content">
                    <p>Hello ${order.shippingAddress.fullName},</p>
                    <p>Good news! Your order <strong>#${order.orderNumber}</strong> from <strong>Sultan Bazar</strong> has been shipped and is on its way to you.</p>
                    
                    <p>It will be delivered to:</p>
                    <p style="background: #f9f9f9; padding: 15px; border-left: 4px solid #16a34a;">
                        ${order.shippingAddress.address}, ${order.shippingAddress.city}<br>
                        Phone: ${order.shippingAddress.phone}
                    </p>

                    <h3>Order Summary:</h3>
                    <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
                        ${order.items.map((item: any) => `
                            <tr style="border-bottom: 1px solid #eee;">
                                <td style="padding: 10px 0; display: flex; align-items: center; gap: 10px;">
                                    ${item.product?.thumbnail ? `<img src="${item.product.thumbnail}" alt="${item.product.name}" style="width: 40px; hieght: 40px; object-fit: cover; border-radius: 4px;" />` : ''}
                                    <div>
                                        <div style="font-weight: bold;">${item.product?.name || 'Product'}</div>
                                        <div style="font-size: 12px; color: #666;">${item.variant.name}</div>
                                    </div>
                                </td>
                                <td style="padding: 10px 0; text-align: right;">${item.quantity} x ৳${item.variant.discountPrice ?? item.variant.price}</td>
                            </tr>
                        `).join('')}
                    </table>

                    <p>Total Paid: <strong>৳${order.totalAmount}</strong></p>

                    <p>We hope you enjoy your products! Thank you for shopping with us.</p>

                    <p style="text-align: center;">
                        <a href="https://sultan-bazar.vercel.app/dashboard/user/orders" class="btn">Track Order</a>
                    </p>
                </div>
                <div class="footer">
                    &copy; 2026 Sultan Bazar. All rights reserved.
                </div>
            </div>
        </body>
        </html>
    `;
};
