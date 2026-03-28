/**
 * Payment Request Seeder
 * Backend database seeder for payment requests
 */

const PaymentPlanSeeder = require('./PaymentPlanSeeder');

class PaymentRequestSeeder {
    constructor() {
        const planSeeder = new PaymentPlanSeeder();
        const plans = planSeeder.getData();
        
        this.paymentRequests = [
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
                created_at: new Date(),
                updated_at: new Date(),
                user: {
                    id: "user_1",
                    name: "Abebe Kebede",
                    email: "abebe@example.com",
                    phone: "+251911234567"
                },
                plan: plans[0]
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
                approved_at: new Date(Date.now() - 86400000),
                approved_by: "admin_1",
                created_at: new Date(Date.now() - 86400000),
                updated_at: new Date(Date.now() - 86400000),
                user: {
                    id: "user_2",
                    name: "Marta Tadesse",
                    email: "marta@example.com",
                    phone: "+251911234568"
                },
                plan: plans[1]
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
                rejected_at: new Date(Date.now() - 172800000),
                rejected_by: "admin_1",
                created_at: new Date(Date.now() - 172800000),
                updated_at: new Date(Date.now() - 172800000),
                user: {
                    id: "user_3",
                    name: "Dawit Haile",
                    email: "dawit@example.com",
                    phone: "+251911234569"
                },
                plan: plans[2]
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
                created_at: new Date(Date.now() - 3600000),
                updated_at: new Date(Date.now() - 3600000),
                user: {
                    id: "user_4",
                    name: "Sara Mohammed",
                    email: "sara@example.com",
                    phone: "+251911234570"
                },
                plan: plans[3]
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
                approved_at: new Date(Date.now() - 7200000),
                approved_by: "admin_2",
                created_at: new Date(Date.now() - 7200000),
                updated_at: new Date(Date.now() - 7200000),
                user: {
                    id: "user_5",
                    name: "Khalid Ahmed",
                    email: "khalid@example.com",
                    phone: "+251911234571"
                },
                plan: plans[0]
            },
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
                created_at: new Date(Date.now() - 10800000),
                updated_at: new Date(Date.now() - 10800000),
                user: {
                    id: "user_6",
                    name: "Fatima Ali",
                    email: "fatima@example.com",
                    phone: "+251911234572"
                },
                plan: plans[1]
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
                approved_at: new Date(Date.now() - 14400000),
                approved_by: "admin_1",
                created_at: new Date(Date.now() - 14400000),
                updated_at: new Date(Date.now() - 14400000),
                user: {
                    id: "user_7",
                    name: "Yohannes Tesfaye",
                    email: "yohannes@example.com",
                    phone: "+251911234573"
                },
                plan: plans[2]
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
                rejected_at: new Date(Date.now() - 18000000),
                rejected_by: "admin_2",
                created_at: new Date(Date.now() - 18000000),
                updated_at: new Date(Date.now() - 18000000),
                user: {
                    id: "user_8",
                    name: "Ruth Daniel",
                    email: "ruth@example.com",
                    phone: "+251911234574"
                },
                plan: plans[3]
            }
        ];
    }

    /**
     * Run the payment request seeder
     */
    async run() {
        console.log('🌱 Seeding payment requests...');
        
        try {
            // In a real database, you would do something like:
            // await PaymentRequest.bulkCreate(this.paymentRequests);
            
            const statusCounts = {
                pending: this.paymentRequests.filter(p => p.status === 'pending').length,
                approved: this.paymentRequests.filter(p => p.status === 'approved').length,
                rejected: this.paymentRequests.filter(p => p.status === 'rejected').length
            };
            
            console.log(`✅ Successfully seeded ${this.paymentRequests.length} payment requests`);
            console.log(`   Pending: ${statusCounts.pending}`);
            console.log(`   Approved: ${statusCounts.approved}`);
            console.log(`   Rejected: ${statusCounts.rejected}`);
            
            return this.paymentRequests;
        } catch (error) {
            console.error('❌ Error seeding payment requests:', error);
            throw error;
        }
    }

    /**
     * Get payment requests data
     */
    getData() {
        return this.paymentRequests;
    }
}

module.exports = PaymentRequestSeeder;
