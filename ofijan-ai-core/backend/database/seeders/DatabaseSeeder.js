/**
 * Main Database Seeder
 * Orchestrates all seeders for the backend database
 */

const PaymentPlanSeeder = require('./PaymentPlanSeeder');
const PaymentRequestSeeder = require('./PaymentRequestSeeder');

class DatabaseSeeder {
    constructor() {
        this.paymentPlanSeeder = new PaymentPlanSeeder();
        this.paymentRequestSeeder = new PaymentRequestSeeder();
    }

    /**
     * Run all seeders
     */
    async run() {
        console.log('🌱 Starting database seeding...\n');
        
        try {
            // Run payment plans seeder first (payment requests depend on plans)
            const paymentPlans = await this.paymentPlanSeeder.run();
            console.log('');
            
            // Run payment requests seeder
            const paymentRequests = await this.paymentRequestSeeder.run();
            console.log('');
            
            // Summary
            console.log('🎉 Database seeding completed successfully!');
            console.log('\n📊 Summary:');
            console.log(`   • ${paymentPlans.length} payment plans seeded`);
            console.log(`   • ${paymentRequests.length} payment requests seeded`);
            console.log(`   • ${paymentRequests.filter(p => p.status === 'pending').length} pending approvals needed`);
            console.log('   • Backend ready for testing at http://localhost:3001/api/admin/payments');
            
            return {
                paymentPlans,
                paymentRequests
            };
        } catch (error) {
            console.error('❌ Database seeding failed:', error);
            throw error;
        }
    }

    /**
     * Get all seeded data
     */
    getAllData() {
        return {
            paymentPlans: this.paymentPlanSeeder.getData(),
            paymentRequests: this.paymentRequestSeeder.getData()
        };
    }
}

module.exports = DatabaseSeeder;
