/**
 * Database Seeders for Payment Plans and Payment Requests
 * This file contains seed data for payment plans and sample payment requests
 * 
 * CORE BUSINESS RULE: Only 2 plans exist:
 * 1. Free Plan → 0 ETB/year
 * 2. Premium Plan → 200 ETB/year
 * Currency: ETB (Ethiopian Birr)
 * Billing cycle: yearly (365 days)
 */

// Payment Plans Seeder - ONLY 2 PLANS
const paymentPlansSeeder = [
    {
        id: 1,
        name: "Free",
        price: 0,
        duration_days: 365,
        duration: "yearly",
        description: "Free tier with limited access to exams and features",
        features: [
            "Access to practice exams",
            "Basic progress tracking",
            "Limited question bank access"
        ],
        is_active: true,
        is_premium: false,
        currency: "ETB",
        billing_cycle: "yearly",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    },
    {
        id: 2,
        name: "Premium",
        price: 200,
        duration_days: 365,
        duration: "yearly",
        description: "Full access to all exams and features for one year",
        features: [
            "Full exam access",
            "Progress tracking",
            "Certificate download",
            "Priority support",
            "All question banks",
            "Analytics dashboard"
        ],
        is_active: true,
        is_premium: true,
        currency: "ETB",
        billing_cycle: "yearly",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    }
];

// Payment Requests Seeder - Updated for 2-plan system (Free: 0 ETB, Premium: 200 ETB)
const paymentRequestsSeeder = [
    {
        id: 1,
        user_id: "user_1",
        plan_id: 1,
        amount: 0,
        currency: "ETB",
        status: "pending",
        screenshot: "payments/payment1.jpg",
        payment_method: "bank_transfer",
        transaction_id: "TXN001234567",
        notes: "Free plan registration",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        user: {
            id: "user_1",
            name: "Abebe Kebede",
            email: "abebe@example.com",
            phone: "+251911234567"
        },
        plan: paymentPlansSeeder[0]  // Free plan
    },
    {
        id: 2,
        user_id: "user_2", 
        plan_id: 2,
        amount: 200,
        currency: "ETB",
        status: "approved",
        screenshot: "payments/payment2.jpg",
        payment_method: "mobile_money",
        transaction_id: "TXN001234568",
        notes: "Premium yearly subscription - 200 ETB",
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
        plan: paymentPlansSeeder[1]  // Premium plan
    },
    {
        id: 3,
        user_id: "user_3",
        plan_id: 2,
        amount: 200,
        currency: "ETB",
        status: "approved",
        screenshot: "payments/payment3.jpg",
        payment_method: "bank_transfer",
        transaction_id: "TXN001234569",
        notes: "Premium yearly subscription - 200 ETB",
        approved_at: new Date(Date.now() - 172800000).toISOString(),
        approved_by: "admin_1",
        created_at: new Date(Date.now() - 172800000).toISOString(),
        updated_at: new Date(Date.now() - 172800000).toISOString(),
        user: {
            id: "user_3",
            name: "Dawit Haile",
            email: "dawit@example.com",
            phone: "+251911234569"
        },
        plan: paymentPlansSeeder[1]  // Premium plan
    },
    {
        id: 4,
        user_id: "user_4",
        plan_id: 1,
        amount: 0,
        currency: "ETB",
        status: "approved",
        screenshot: "payments/payment4.jpg",
        payment_method: "mobile_money",
        transaction_id: "TXN001234570",
        notes: "Free plan registration",
        approved_at: new Date(Date.now() - 3600000).toISOString(),
        approved_by: "admin_1",
        created_at: new Date(Date.now() - 3600000).toISOString(),
        updated_at: new Date(Date.now() - 3600000).toISOString(),
        user: {
            id: "user_4",
            name: "Sara Mohammed",
            email: "sara@example.com",
            phone: "+251911234570"
        },
        plan: paymentPlansSeeder[0]  // Free plan
    },
    {
        id: 5,
        user_id: "user_5",
        plan_id: 2,
        amount: 200,
        currency: "ETB",
        status: "approved",
        screenshot: "payments/payment5.jpg",
        payment_method: "bank_transfer",
        transaction_id: "TXN001234571",
        notes: "Premium yearly subscription - 200 ETB",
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
        plan: paymentPlansSeeder[1]  // Premium plan
    }
];

// Additional payment requests for testing pagination - Updated for 2-plan system
const additionalPaymentRequests = [
    {
        id: 6,
        user_id: "user_6",
        plan_id: 2,
        amount: 200,
        currency: "ETB",
        status: "pending",
        screenshot: "payments/payment6.jpg",
        payment_method: "mobile_money",
        transaction_id: "TXN001234572",
        notes: "Premium yearly subscription - 200 ETB",
        created_at: new Date(Date.now() - 10800000).toISOString(),
        updated_at: new Date(Date.now() - 10800000).toISOString(),
        user: {
            id: "user_6",
            name: "Fatima Ali",
            email: "fatima@example.com",
            phone: "+251911234572"
        },
        plan: paymentPlansSeeder[1]  // Premium plan
    },
    {
        id: 7,
        user_id: "user_7",
        plan_id: 2,
        amount: 200,
        currency: "ETB",
        status: "approved",
        screenshot: "payments/payment7.jpg",
        payment_method: "bank_transfer",
        transaction_id: "TXN001234573",
        notes: "Premium yearly subscription - 200 ETB",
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
        plan: paymentPlansSeeder[1]  // Premium plan
    },
    {
        id: 8,
        user_id: "user_8",
        plan_id: 2,
        amount: 200,
        currency: "ETB",
        status: "approved",
        screenshot: "payments/payment8.jpg",
        payment_method: "mobile_money",
        transaction_id: "TXN001234574",
        notes: "Premium yearly subscription - 200 ETB",
        approved_at: new Date(Date.now() - 18000000).toISOString(),
        approved_by: "admin_2",
        created_at: new Date(Date.now() - 18000000).toISOString(),
        updated_at: new Date(Date.now() - 18000000).toISOString(),
        user: {
            id: "user_8",
            name: "Ruth Daniel",
            email: "ruth@example.com",
            phone: "+251911234574"
        },
        plan: paymentPlansSeeder[1]  // Premium plan
    }
];

// Import the scholarship seeder
const ScholarshipSeeder = require('./database/seeders/ScholarshipSeeder');

// Initialize scholarship seeder
const scholarshipSeeder = new ScholarshipSeeder();

// Combine all payment requests
const allPaymentRequests = [...paymentRequestsSeeder, ...additionalPaymentRequests];

// Scholarship Types Seeder
const scholarshipTypesSeeder = [
    { id: 1, type_name: "Full Tuition Scholarship", description: "Covers 100% of tuition fees" },
    { id: 2, type_name: "Partial Tuition Scholarship", description: "Covers 25-75% of tuition fees" },
    { id: 3, type_name: "Research Grant", description: "Funding for specific research projects" },
    { id: 4, type_name: "Accommodation Grant", description: "Covers housing and living expenses" },
    { id: 5, type_name: "Merit-based Award", description: "Awarded based on academic excellence" },
    { id: 6, type_name: "Need-based Financial Aid", description: "Awarded based on financial circunstancias" }
];

// Scholarship Preferences Seeder
const scholarshipPreferencesSeeder = [
    {
        id: 1,
        student_id: 101,
        scholarship_type_id: 1,
        preferred_education_level: "undergraduate",
        preferred_location: "United States",
        preferred_currency: "$",
        preferred_amount_min: 20000,
        preferred_amount_max: 50000,
        preferred_deadline_range: "within_3_months",
        auto_apply_enabled: true,
        created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
        student: { id: 101, name: "Samuel Tadesse", email: "samuel@example.com" },
        scholarship_type: scholarshipTypesSeeder[0]
    },
    {
        id: 2,
        student_id: 102,
        scholarship_type_id: 2,
        preferred_education_level: "postgraduate",
        preferred_location: "Germany",
        preferred_currency: "€",
        preferred_amount_min: 5000,
        preferred_amount_max: 15000,
        preferred_deadline_range: "within_6_months",
        auto_apply_enabled: false,
        created_at: new Date(Date.now() - 86400000 * 5).toISOString(),
        student: { id: 102, name: "Helen Gebre", email: "helen@example.com" },
        scholarship_type: scholarshipTypesSeeder[1]
    },
    {
        id: 3,
        student_id: 103,
        scholarship_type_id: 3,
        preferred_education_level: "postgraduate",
        preferred_location: "Canada",
        preferred_currency: "$",
        preferred_amount_min: 10000,
        preferred_amount_max: 30000,
        preferred_deadline_range: "flexible",
        auto_apply_enabled: true,
        created_at: new Date(Date.now() - 3600000 * 4).toISOString(),
        student: { id: 103, name: "Yonas Alemu", email: "yonas@example.com" },
        scholarship_type: scholarshipTypesSeeder[2]
    },
    {
        id: 4,
        student_id: 104,
        scholarship_type_id: 5,
        preferred_education_level: "undergraduate",
        preferred_location: "China",
        preferred_currency: "¥",
        preferred_amount_min: 30000,
        preferred_amount_max: 60000,
        preferred_deadline_range: "within_1_month",
        auto_apply_enabled: true,
        created_at: new Date(Date.now() - 1800000).toISOString(),
        student: { id: 104, name: "Marta Belay", email: "marta.b@example.com" },
        scholarship_type: scholarshipTypesSeeder[4]
    },
    {
        id: 5,
        student_id: 105,
        scholarship_type_id: 1,
        preferred_education_level: "high_school",
        preferred_location: "Turkey",
        preferred_currency: "$",
        preferred_amount_min: 2000,
        preferred_amount_max: 10000,
        preferred_deadline_range: "within_3_months",
        auto_apply_enabled: false,
        created_at: new Date(Date.now() - 86400000 * 10).toISOString(),
        student: { id: 105, name: "Daniel Kassahun", email: "daniel@example.com" },
        scholarship_type: scholarshipTypesSeeder[0]
    }
];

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
    scholarshipTypesSeeder,
    scholarshipPreferencesSeeder,
    scholarshipSeeder, // Add the scholarship seeder
    seedPaymentPlans,
    seedPaymentRequests,
    seedAllPaymentData,
    seedAllScholarshipData: () => ({
        scholarshipTypes: scholarshipTypesSeeder,
        scholarshipPreferences: scholarshipPreferencesSeeder,
        scholarships: scholarshipSeeder.getData() // Add scholarships data
    }),
    seedScholarships: () => scholarshipSeeder.run() // Add function to run scholarship seeder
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
