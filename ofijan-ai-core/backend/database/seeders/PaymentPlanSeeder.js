/**
 * Payment Plan Seeder
 * Backend database seeder for payment plans
 */

class PaymentPlanSeeder {
    constructor() {
        this.paymentPlans = [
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
                created_at: new Date(),
                updated_at: new Date()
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
                created_at: new Date(),
                updated_at: new Date()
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
                created_at: new Date(),
                updated_at: new Date()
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
