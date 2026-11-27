import React, { useEffect, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import axios from 'axios';
import { ArrowLeft, ArrowRight, CircleAlert, CircleCheck, Clock3, CreditCard, RotateCcw } from 'lucide-react';
import MainLayout from '../Layouts/MainLayout';

const euro = cents => `€${(Number(cents) / 100).toFixed(2)}`;

export default function PaymentReturn({ order }) {
    const { payments } = usePage().props;
    const [status, setStatus] = useState(order.status);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');

    useEffect(() => {
        if (status !== 'pending') return;
        let active = true;
        let timer;
        let attempts = 0;

        const checkStatus = async () => {
            try {
                const { data } = await axios.get(`/api/payments/orders/${encodeURIComponent(order.reference)}/status`);
                if (!active) return;
                setStatus(data.status);
                if (data.status === 'confirmed') router.reload({ only: ['auth'] });
                if (data.status !== 'pending') return;
            } catch {
                if (active) setMessage('We could not check the payment yet. Please refresh this page in a moment.');
            }
            if (active && attempts++ < 14) timer = window.setTimeout(checkStatus, 4000);
        };

        checkStatus();
        return () => { active = false; window.clearTimeout(timer); };
    }, [order.reference, status]);

    const retryPayment = async () => {
        setBusy(true);
        setMessage('');
        try {
            const current = await axios.get(`/api/payments/orders/${encodeURIComponent(order.reference)}/status`);
            setStatus(current.data.status);
            if (current.data.status !== 'failed') {
                setMessage('This payment has changed status. Review the result before starting another deposit.');
                return;
            }
            const response = await axios.post('/deposit', { package: order.package });
            window.location.assign(response.data.hppUrl);
        } catch (error) {
            setMessage(error.response?.data?.message || 'The payment page could not be opened. Please try again later.');
        } finally {
            setBusy(false);
        }
    };

    const confirmed = status === 'confirmed';
    const failed = status === 'failed';
    const testProcessed = status === 'test_processed';
    const Icon = confirmed || testProcessed ? CircleCheck : failed ? CircleAlert : Clock3;
    const title = confirmed ? 'Payment confirmed' : testProcessed ? 'Test payment completed' : failed ? 'Payment unsuccessful' : 'Checking your payment';
    const description = confirmed
        ? `${euro(order.amountCents)} was added to your EUR wallet.`
        : testProcessed ? 'This was a test transaction. Your EUR wallet was not credited.'
            : failed ? 'The payment was not completed and your EUR wallet was not credited. You can start a new checkout for the same amount below.'
                : 'We are checking the invoice with the payment provider. Please do not start another payment while its result is pending.';

    return <MainLayout>
        <Head title={`${title} · Neonwin`} />
        <div className="mx-auto w-full max-w-3xl px-4 py-14 sm:py-20">
            <Link href="/" className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white"><ArrowLeft size={16} /> Back to lobby</Link>
            <section className="mt-8 overflow-hidden rounded-3xl border border-white/10 bg-[#14161f] shadow-2xl">
                <div className="border-b border-white/10 bg-gradient-to-br from-purple-500/15 via-[#181923] to-[#14161f] px-6 py-9 sm:px-10">
                    <span className="nw-eyebrow text-purple-300">NEONWIN · PAYMENT RESULT</span>
                    <div className="mt-7 flex items-start gap-5">
                        <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border ${failed ? 'border-rose-400/30 bg-rose-400/10 text-rose-300' : confirmed || testProcessed ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300' : 'border-amber-400/30 bg-amber-400/10 text-amber-300'}`}><Icon size={28} /></div>
                        <div><h1 className="text-3xl font-bold sm:text-4xl">{title}</h1><p className="mt-3 max-w-xl text-sm leading-6 text-gray-300">{description}</p></div>
                    </div>
                </div>
                <div className="px-6 py-7 sm:px-10">
                    <h2 className="flex items-center gap-2 text-lg font-semibold"><CreditCard size={18} className="text-purple-300" /> Order details</h2>
                    <dl className="mt-5 divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/[0.02] px-5">
                        <div className="flex justify-between gap-4 py-4 text-sm"><dt className="text-gray-400">Deposit package</dt><dd className="font-semibold">{euro(order.amountCents)} EUR</dd></div>
                        <div className="flex justify-between gap-4 py-4 text-sm"><dt className="text-gray-400">Amount</dt><dd className="font-semibold tabular-nums">{euro(order.amountCents)}</dd></div>
                        <div className="flex justify-between gap-4 py-4 text-sm"><dt className="text-gray-400">Status</dt><dd className="font-semibold">{title}</dd></div>
                        <div className="flex flex-col gap-1 py-4 text-sm sm:flex-row sm:justify-between sm:gap-4"><dt className="text-gray-400">Order reference</dt><dd className="break-all font-mono text-xs text-gray-200">{order.reference}</dd></div>
                        {order.createdAt && <div className="flex justify-between gap-4 py-4 text-sm"><dt className="text-gray-400">Created</dt><dd><time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleString()}</time></dd></div>}
                    </dl>
                    {message && <p role="status" className="mt-5 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm text-amber-100">{message}</p>}
                    <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                        {failed && <button type="button" onClick={retryPayment} disabled={busy || !payments?.enabled} className="nw-button nw-button-purple justify-center disabled:opacity-50"><RotateCcw size={16} /> {busy ? 'Opening payment page…' : 'Try payment again'}</button>}
                        <Link href="/" className="nw-button justify-center border border-white/15 bg-white/5">Return to lobby <ArrowRight size={16} /></Link>
                    </div>
                    {failed && !payments?.enabled && <p className="mt-3 text-xs text-amber-200">Payments are temporarily unavailable. Please try again later.</p>}
                    <p className="mt-6 text-xs leading-5 text-gray-500">A new attempt creates a new order. Your wallet is credited only after the payment provider confirms it. If you think you were charged, contact support with the order reference before retrying.</p>
                </div>
            </section>
        </div>
    </MainLayout>;
}
