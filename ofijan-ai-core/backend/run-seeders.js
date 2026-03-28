/**
 * Seeder Runner Script
 * Run this script to seed payment plans and payment requests
 */

const { seedAllPaymentData } = require('./seeders');

console.log('🌱 Starting Payment Data Seeding...\n');

try {
    const paymentData = seedAllPaymentData();
    
    console.log('✅ === PAYMENT PLANS SEEDED ===');
    paymentData.paymentPlans.forEach((plan, index) => {
        console.log(`${index + 1}. ${plan.name} - ETB ${plan.price} (${plan.duration} days)`);
        console.log(`   Features: ${plan.features.join(', ')}`);
        console.log('');
    });
    
    console.log(`✅ === PAYMENT REQUESTS SEEDED (${paymentData.paymentRequests.length} total) ===`);
    const statusCounts = {
        pending: paymentData.paymentRequests.filter(p => p.status === 'pending').length,
        approved: paymentData.paymentRequests.filter(p => p.status === 'approved').length,
        rejected: paymentData.paymentRequests.filter(p => p.status === 'rejected').length
    };
    
    console.log(`   Pending: ${statusCounts.pending}`);
    console.log(`   Approved: ${statusCounts.approved}`);
    console.log(`   Rejected: ${statusCounts.rejected}`);
    console.log('');
    
    paymentData.paymentRequests.forEach((payment, index) => {
        console.log(`${index + 1}. ${payment.user.name} - ${payment.plan.name} - ${payment.status.toUpperCase()}`);
        console.log(`   Amount: ETB ${payment.amount} | Method: ${payment.payment_method}`);
        console.log(`   Transaction ID: ${payment.transaction_id}`);
        console.log('');
    });
    
    console.log('🎉 Payment data seeding completed successfully!');
    console.log('\n📊 Summary:');
    console.log(`   • ${paymentData.paymentPlans.length} payment plans seeded`);
    console.log(`   • ${paymentData.paymentRequests.length} payment requests seeded`);
    console.log(`   • ${statusCounts.pending} pending approvals needed`);
    console.log(`   • Backend ready for testing at http://localhost:3001/api/admin/payments`);
    
} catch (error) {
    console.error('❌ Error seeding payment data:', error);
    process.exit(1);
}
