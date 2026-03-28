/**
 * Database Seeders for Payment Plans and Payment Requests
 * This file contains seed data for payment plans and sample payment requests
 */

// Payment Plans Seeder
const paymentPlansSeeder = [
    {
        id: 1,
        name: "Monthly",
        price: 199,
        duration: 30,
        description: "Access for 1 month",
        features: [
            "Full exam access",
            "Progress tracking", 
            "Certificate download"
        ],
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    },
    {
        id: 2,
        name: "3 Months",
        price: 499,
        duration: 90,
        description: "Access for 3 months",
        features: [
            "Full exam access",
            "Progress tracking",
            "Certificate download", 
            "Priority support"
        ],
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    },
    {
        id: 3,
        name: "6 Months",
        price: 899,
        duration: 180,
        description: "Access for 6 months",
        features: [
            "Full exam access",
            "Progress tracking",
            "Certificate download",
            "Priority support",
            "Study materials"
        ],
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    },
    {
        id: 4,
        name: "Yearly",
        price: 1499,
        duration: 365,
        description: "Access for 1 year",
        features: [
            "Full exam access",
            "Progress tracking",
            "Certificate download",
            "Priority support",
            "Study materials",
            "1-on-1 tutoring"
        ],
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    }
];

// Payment Requests Seeder
const paymentRequestsSeeder = [
    {
        id: 1,
        user_id: "user_1",
        plan_id: 1,
        amount: 199,
        status: "pending",
        screenshot: "payments/payment1.jpg",
        payment_method: "bank_transfer",
        transaction_id: "TXN001234567",
        notes: "Payment made via CBE bank transfer",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        user: {
            id: "user_1",
            name: "Abebe Kebede",
            email: "abebe@example.com",
            phone: "+251911234567"
        },
        plan: paymentPlansSeeder[0]
    },
    {
        id: 2,
        user_id: "user_2", 
        plan_id: 2,
        amount: 499,
        status: "approved",
        screenshot: "payments/payment2.jpg",
        payment_method: "mobile_money",
        transaction_id: "TXN001234568",
        notes: "Payment via TeleBirr",
        approved_at: new Date(Date.now() - 86400000).toISOString(),
        approved_by: "admin_1",
        created_at: new Date(Date.now() - 86400000).toISOString(),
        updated_at: new Date(Date.now() - 86400000).toISOString(),
        user: {
            id: "user_2",
            name: "Marta Tadesse",
            email: "marta@example.com",
            phone: "+251911234568"
        },
        plan: paymentPlansSeeder[1]
    },
    {
        id: 3,
        user_id: "user_3",
        plan_id: 3,
        amount: 899,
        status: "rejected",
        screenshot: "payments/payment3.jpg",
        payment_method: "bank_transfer",
        transaction_id: "TXN001234569",
        notes: "Screenshot unclear - request resubmission",
        rejection_reason: "Payment receipt not clearly visible",
        rejected_at: new Date(Date.now() - 172800000).toISOString(),
        rejected_by: "admin_1",
        created_at: new Date(Date.now() - 172800000).toISOString(),
        updated_at: new Date(Date.now() - 172800000).toISOString(),
        user: {
            id: "user_3",
            name: "Dawit Haile",
            email: "dawit@example.com",
            phone: "+251911234569"
        },
        plan: paymentPlansSeeder[2]
    },
    {
        id: 4,
        user_id: "user_4",
        plan_id: 4,
        amount: 1499,
        status: "pending",
        screenshot: "payments/payment4.jpg",
        payment_method: "mobile_money",
        transaction_id: "TXN001234570",
        notes: "Yearly subscription payment",
        created_at: new Date(Date.now() - 3600000).toISOString(),
        updated_at: new Date(Date.now() - 3600000).toISOString(),
        user: {
            id: "user_4",
            name: "Sara Mohammed",
            email: "sara@example.com",
            phone: "+251911234570"
        },
        plan: paymentPlansSeeder[3]
    },
    {
        id: 5,
        user_id: "user_5",
        plan_id: 1,
        amount: 199,
        status: "approved",
        screenshot: "payments/payment5.jpg",
        payment_method: "bank_transfer",
        transaction_id: "TXN001234571",
        notes: "Monthly subscription payment",
        approved_at: new Date(Date.now() - 7200000).toISOString(),
        approved_by: "admin_2",
        created_at: new Date(Date.now() - 7200000).toISOString(),
        updated_at: new Date(Date.now() - 7200000).toISOString(),
        user: {
            id: "user_5",
            name: "Khalid Ahmed",
            email: "khalid@example.com",
            phone: "+251911234571"
        },
        plan: paymentPlansSeeder[0]
    }
];

// Additional payment requests for testing pagination
const additionalPaymentRequests = [
    {
        id: 6,
        user_id: "user_6",
        plan_id: 2,
        amount: 499,
        status: "pending",
        screenshot: "payments/payment6.jpg",
        payment_method: "mobile_money",
        transaction_id: "TXN001234572",
        notes: "3 months subscription payment",
        created_at: new Date(Date.now() - 10800000).toISOString(),
        updated_at: new Date(Date.now() - 10800000).toISOString(),
        user: {
            id: "user_6",
            name: "Fatima Ali",
            email: "fatima@example.com",
            phone: "+251911234572"
        },
        plan: paymentPlansSeeder[1]
    },
    {
        id: 7,
        user_id: "user_7",
        plan_id: 3,
        amount: 899,
        status: "approved",
        screenshot: "payments/payment7.jpg",
        payment_method: "bank_transfer",
        transaction_id: "TXN001234573",
        notes: "6 months subscription payment",
        approved_at: new Date(Date.now() - 14400000).toISOString(),
        approved_by: "admin_1",
        created_at: new Date(Date.now() - 14400000).toISOString(),
        updated_at: new Date(Date.now() - 14400000).toISOString(),
        user: {
            id: "user_7",
            name: "Yohannes Tesfaye",
            email: "yohannes@example.com",
            phone: "+251911234573"
        },
        plan: paymentPlansSeeder[2]
    },
    {
        id: 8,
        user_id: "user_8",
        plan_id: 4,
        amount: 1499,
        status: "rejected",
        screenshot: "payments/payment8.jpg",
        payment_method: "mobile_money",
        transaction_id: "TXN001234574",
        notes: "Payment amount doesn't match plan price",
        rejection_reason: "Incorrect payment amount",
        rejected_at: new Date(Date.now() - 18000000).toISOString(),
        rejected_by: "admin_2",
        created_at: new Date(Date.now() - 18000000).toISOString(),
        updated_at: new Date(Date.now() - 18000000).toISOString(),
        user: {
            id: "user_8",
            name: "Ruth Daniel",
            email: "ruth@example.com",
            phone: "+251911234574"
        },
        plan: paymentPlansSeeder[3]
    }
];

// Combine all payment requests
const allPaymentRequests = [...paymentRequestsSeeder, ...additionalPaymentRequests];

// Seeder functions
const seedPaymentPlans = () => {
    console.log('🌱 Seeding payment plans...');
    return paymentPlansSeeder;
};

const seedPaymentRequests = () => {
    console.log('🌱 Seeding payment requests...');
    return allPaymentRequests;
};

const seedAllPaymentData = () => {
    console.log('🌱 Seeding all payment data...');
    return {
        paymentPlans: paymentPlansSeeder,
        paymentRequests: allPaymentRequests
    };
};

// Export seeders
module.exports = {
    paymentPlansSeeder,
    paymentRequestsSeeder,
    additionalPaymentRequests,
    allPaymentRequests,
    seedPaymentPlans,
    seedPaymentRequests,
    seedAllPaymentData
};

// If running directly, output the seed data
if (require.main === module) {
    const paymentData = seedAllPaymentData();
    console.log('\n=== PAYMENT PLANS ===');
    console.log(JSON.stringify(paymentData.paymentPlans, null, 2));
    console.log('\n=== PAYMENT REQUESTS ===');
    console.log(JSON.stringify(paymentData.paymentRequests, null, 2));
    console.log(`\n✅ Seeded ${paymentData.paymentPlans.length} payment plans`);
    console.log(`✅ Seeded ${paymentData.paymentRequests.length} payment requests`);
}
