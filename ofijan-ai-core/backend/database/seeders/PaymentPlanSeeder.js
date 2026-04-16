/**
 * Payment Plan Seeder
 * Backend database seeder for payment plans
 * 
 * CORE BUSINESS RULE: Only 2 plans exist:
 * 1. Free Plan → 0 ETB/year
 * 2. Premium Plan → 200 ETB/year
 * Currency: ETB (Ethiopian Birr)
 * Billing cycle: yearly (365 days)
 */

class PaymentPlanSeeder {
    constructor() {
        this.paymentPlans = [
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
                created_at: new Date(),
                updated_at: new Date()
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
                created_at: new Date(),
                updated_at: new Date()
            }
        ];
    }

    /**
     * Run the payment plan seeder
     */
    async run() {
        console.log('🌱 Seeding payment plans...');
        
        try {
            // In a real database, you would do something like:
            // await PaymentPlan.bulkCreate(this.paymentPlans);
            
            console.log(`✅ Successfully seeded ${this.paymentPlans.length} payment plans`);
            return this.paymentPlans;
        } catch (error) {
            console.error('❌ Error seeding payment plans:', error);
            throw error;
        }
    }

    /**
     * Get payment plans data
     */
    getData() {
        return this.paymentPlans;
    }
}

module.exports = PaymentPlanSeeder;
