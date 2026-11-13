'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogoMark } from '@/components/layout/LogoMark';
import { ROUTES } from '@/lib/constants/routes';

/**
 * Deterministic pseudo-random number generator for procedural QR matrix generation.
 * @param {number} seed Initial numeric seed
 * @returns {() => number} Random float supplier between 0 and 1
 */
function rng(seed: number) {
  return function () {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/**
 * Generates an SVG path string representing a 25x25 QR matrix with finder patterns.
 * @returns {string} SVG path definition
 */
function generateQrPath(): string {
  const N = 25;
  const random = rng(7421);
  const grid: boolean[][] = Array.from({ length: N }, () => Array(N).fill(false));

  const applyFinder = (x0: number, y0: number) => {
    for (let dy = 0; dy < 7; dy++) {
      for (let dx = 0; dx < 7; dx++) {
        const isBorder = dx === 0 || dx === 6 || dy === 0 || dy === 6;
        const isCore = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4;
        grid[y0 + dy][x0 + dx] = isBorder || isCore;
      }
    }
  };

  applyFinder(1, 1);
  applyFinder(N - 8, 1);
  applyFinder(1, N - 8);

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (
        (x < 9 && y < 9) ||
        (x > N - 10 && y < 9) ||
        (x < 9 && y > N - 10)
      ) {
        continue;
      }
      grid[y][x] = random() > 0.52;
    }
  }

  let pathData = '';
  for (let y = 0; y < N; y++) {
    let x = 0;
    while (x < N) {
      if (grid[y][x]) {
        const startX = x;
        while (x < N && grid[y][x]) x++;
        pathData += `M${startX} ${y}h${x - startX}v1h-${x - startX}z`;
      } else {
        x++;
      }
    }
  }
  return pathData;
}

const FAQ_ITEMS = [
  {
    q: 'What happens if I do not finish paying in time?',
    a: 'Your tickets are held for 10 minutes. If the hold runs out, they go back on sale. If your payment clears just after the hold ends and tickets are still available, you get them. If they are gone, you are refunded.',
  },
  {
    q: 'Is there a limit on how many tickets I can buy?',
    a: 'Organizers can set a maximum per person for each ticket type, so a few people cannot buy everything.',
  },
  {
    q: 'Are free events supported?',
    a: 'Yes. A ticket type with a price of zero is issued straight away, with no payment step.',
  },
  {
    q: 'Do I need to print my ticket?',
    a: 'No. Your ticket and QR code live in your account. Show the QR on your phone at the door.',
  },
  {
    q: 'How do organizers get paid, and what does Rally charge?',
    a: 'Rally takes a platform fee of 5% on paid tickets. Free tickets carry no fee. Your dashboard shows sales, fees and refunds per event, and what is owed to you.',
  },
];

/**
 * Public landing view showcasing the platform, ticketing lifecycle,
 * fair hold policy, cryptographic verification, and event analytics.
 *
 * @returns {React.ReactElement} Landing page view
 */
export function LandingView(): React.ReactElement {
  const router = useRouter();
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const toggleFaq = (index: number) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  const qrPathD = generateQrPath();

  return (
    <div className="landing-root">
      {/* HERO SECTION */}
      <div className="landing-hero-wrap">
        <section className="wrap hero" aria-labelledby="rally-title">
          <div className="stage stage-hero">
            <h1 className="wordmark wordmark-hero-white" id="rally-title">
              Rally
            </h1>
          </div>

          <div className="hero-tagline-wrap">
            <p className="hero-tagline">Where events come together</p>
          </div>

          <div className="hero-foot">
            <ul className="facts">
              <li>Pay with Chapa</li>
              <li>QR tickets</li>
              <li>Prices in birr</li>
            </ul>
          </div>
        </section>
      </div>

      <main id="top">
        {/* FOR ATTENDEES SECTION */}
        <section className="section" id="attendees" aria-labelledby="att-title">
          <div className="wrap">
            {/* Step 1-4 Flow with Sticky Ticket Mockup */}
            <div className="split">
              <div>
                <p className="eyebrow">For attendees</p>
                <h2 id="att-title">From phone to front row in four steps.</h2>
                <p className="lede">
                  See what is on, pay without leaving your phone, and carry your ticket in your pocket.
                </p>
                <ol className="steps">
                  <li className="step">
                    <span className="tag" style={{ '--c': '#ff4d8d' } as React.CSSProperties}>01 · Find</span>
                    <div>
                      <h3>Discover events</h3>
                      <p>Browse what is on by date, place and type. The venue, the details and the price in birr are all there before you decide.</p>
                    </div>
                  </li>
                  <li className="step">
                    <span className="tag" style={{ '--c': '#ff9a2e' } as React.CSSProperties}>02 · Pay</span>
                    <div>
                      <h3>Pay with Chapa</h3>
                      <p>Check out from your phone, wherever you are. Chapa handles the payment, so you use the wallet, bank or card you already have.</p>
                    </div>
                  </li>
                  <li className="step">
                    <span className="tag" style={{ '--c': '#3ddc84' } as React.CSSProperties}>03 · Ticket</span>
                    <div>
                      <h3>Get a ticket and QR</h3>
                      <p>As soon as the payment clears, your ticket is waiting in your account with its own QR code. It is also emailed to you. Nothing to print.</p>
                    </div>
                  </li>
                  <li className="step">
                    <span className="tag" style={{ '--c': '#3b7bff' } as React.CSSProperties}>04 · Door</span>
                    <div>
                      <h3>Check in in seconds</h3>
                      <p>Show your QR at the entrance. It is scanned and checked on the spot, and you are in.</p>
                    </div>
                  </li>
                </ol>
              </div>

              <div className="sticky">
                <article className="ticket" aria-label="Sample ticket">
                  <div className="ticket-art"><span className="chip">Sample ticket</span></div>
                  <div className="ticket-body">
                    <h3 className="ticket-title">Addis Jazz Sessions</h3>
                    <dl className="meta">
                      <div><dt>Date</dt><dd>Sat 21 Nov 2026</dd></div>
                      <div><dt>Doors</dt><dd>6:30 PM</dd></div>
                      <div><dt>Venue</dt><dd>Bole Garden Stage</dd></div>
                      <div><dt>Ticket</dt><dd>2 × General · ETB 1,600</dd></div>
                    </dl>
                  </div>
                  <hr className="perf" />
                  <div className="ticket-qr">
                    <div className="qr" id="qr" role="img" aria-label="Sample QR code">
                      <svg viewBox="-1 -1 27 27" shapeRendering="crispEdges" aria-hidden="true">
                        <path d={qrPathD} fill="var(--qr-fg)" />
                      </svg>
                    </div>
                    <p>
                      <span className="code">RLY-4F7K-92QD</span>
                      <span className="entry">Admits two</span>
                      <span className="paid">Paid with Chapa</span>
                    </p>
                  </div>
                </article>
              </div>
            </div>

            {/* Fair Checkout Section */}
            <div className="attendees-subblock fair-checkout-wrap">
              <div className="split">
                <div>
                  <p className="eyebrow">Fair checkout</p>
                  <h3 className="subheading-display">Your ticket is held while you pay.</h3>
                  <p className="lede">
                    When you start checkout, we hold your tickets for 10 minutes so nobody takes your seat while you pay. Events are never oversold, and if you do not finish, the tickets go back on sale.
                  </p>
                  <div className="hold-guarantees">
                    <div className="guarantee-item">
                      <span className="guarantee-dot" aria-hidden="true" />
                      <span>10-minute cart lock guarantee</span>
                    </div>
                    <div className="guarantee-item">
                      <span className="guarantee-dot" aria-hidden="true" />
                      <span>Events are never oversold</span>
                    </div>
                    <div className="guarantee-item">
                      <span className="guarantee-dot" aria-hidden="true" />
                      <span>Unfinished orders return directly to sale</span>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="checkout-card" aria-label="Sample checkout reservation">
                    <div className="checkout-card-top">
                      <span className="chip">Sample checkout</span>
                      <span className="held-status-pill">
                        <span className="pulsing-emerald-dot" aria-hidden="true" />
                        Held for you
                      </span>
                    </div>

                    <div>
                      <p className="checkout-event-title">2 × General · Addis Jazz Sessions</p>
                      <div className="checkout-timer-row">
                        <div className="timer-display-box">
                          <span className="timer-label">Time remaining</span>
                          <span className="timer-val">09:42</span>
                        </div>
                        <div className="timer-gauge-box">
                          <div className="timer-gauge-track">
                            <div className="timer-gauge-fill" style={{ width: '85%' }} />
                          </div>
                          <span className="timer-caption">Tickets reserved for your session</span>
                        </div>
                      </div>
                    </div>

                    <div className="checkout-price-breakdown">
                      <div className="price-row">
                        <span>2 × General Admission</span>
                        <b>ETB 1,600</b>
                      </div>
                      <div className="price-row">
                        <span>Checkout processing</span>
                        <b>ETB 0</b>
                      </div>
                      <div className="price-row total">
                        <span>Total amount</span>
                        <b>ETB 1,600</b>
                      </div>
                    </div>

                    <div className="checkout-card-foot">
                      <span>Payments verified directly with Chapa</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Verification & Security Grid (3 Pillars) */}
            <div className="attendees-subblock">
              <div className="trust-grid">
                <div className="trust-card">
                  <div className="trust-card-header">
                    <span className="trust-number">01</span>
                    <span className="chip">Cryptography</span>
                  </div>
                  <h4>Signed QR codes</h4>
                  <p>Every QR code is cryptographically signed, so a copied or edited code fails at the door.</p>
                  <div className="trust-badge">
                    <span className="trust-indicator-dot" />
                    <span>Cryptographic signature</span>
                  </div>
                </div>

                <div className="trust-card">
                  <div className="trust-card-header">
                    <span className="trust-number">02</span>
                    <span className="chip">Entry control</span>
                  </div>
                  <h4>One ticket, one entry</h4>
                  <p>Once a ticket is scanned in, a second scan is rejected, even if two doors scan at the same moment.</p>
                  <div className="trust-badge">
                    <span className="trust-indicator-dot" />
                    <span>Instant duplicate rejection</span>
                  </div>
                </div>

                <div className="trust-card">
                  <div className="trust-card-header">
                    <span className="trust-number">03</span>
                    <span className="chip">Payment</span>
                  </div>
                  <h4>Payments verified with Chapa</h4>
                  <p>A ticket is issued only after Chapa confirms your payment and the amount matches.</p>
                  <div className="trust-badge">
                    <span className="trust-indicator-dot" />
                    <span>Verified Chapa confirmation</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FOR ORGANIZERS SECTION */}
        <section className="section band" id="organizers" aria-labelledby="org-title">
          <div className="wrap">
            {/* Top Overview: Live Dashboard & 3 Lifecycle Phases */}
            <div className="split">
              <div className="sticky">
                <div className="dash" aria-label="Sample organizer dashboard">
                  <div className="dash-head">
                    <span className="dash-title">Addis Jazz Sessions</span>
                    <span className="chip">Sample data</span>
                  </div>
                  <div className="stats">
                    <div className="stat"><b>412 / 500</b><span>Tickets sold</span></div>
                    <div className="stat"><b>268</b><span>Checked in</span></div>
                    <div className="stat"><b>ETB 329,600</b><span>Sales</span></div>
                  </div>
                  <div>
                    <p className="chart-cap">Tickets sold per day</p>
                    <div
                      className="bars"
                      role="img"
                      aria-label="Tickets sold per day: Monday 38, Tuesday 61, Wednesday 44, Thursday 97, Friday 72, Saturday 51, Sunday 49"
                    >
                      <div className="bar">
                        <span className="val">38</span>
                        <div className="track"><i style={{ '--v': 38 } as React.CSSProperties}></i></div>
                        <span className="day">Mon</span>
                      </div>
                      <div className="bar">
                        <span className="val">61</span>
                        <div className="track"><i style={{ '--v': 61 } as React.CSSProperties}></i></div>
                        <span className="day">Tue</span>
                      </div>
                      <div className="bar">
                        <span className="val">44</span>
                        <div className="track"><i style={{ '--v': 44 } as React.CSSProperties}></i></div>
                        <span className="day">Wed</span>
                      </div>
                      <div className="bar">
                        <span className="val">97</span>
                        <div className="track"><i style={{ '--v': 97 } as React.CSSProperties}></i></div>
                        <span className="day">Thu</span>
                      </div>
                      <div className="bar">
                        <span className="val">72</span>
                        <div className="track"><i style={{ '--v': 72 } as React.CSSProperties}></i></div>
                        <span className="day">Fri</span>
                      </div>
                      <div className="bar">
                        <span className="val">51</span>
                        <div className="track"><i style={{ '--v': 51 } as React.CSSProperties}></i></div>
                        <span className="day">Sat</span>
                      </div>
                      <div className="bar">
                        <span className="val">49</span>
                        <div className="track"><i style={{ '--v': 49 } as React.CSSProperties}></i></div>
                        <span className="day">Sun</span>
                      </div>
                    </div>
                  </div>
                  <div>
                    <div className="meter-row"><span>Checked in</span><span>268 of 412 · 65%</span></div>
                    <div
                      className="meter"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={412}
                      aria-valuenow={268}
                      aria-label="Checked in"
                    >
                      <div className="meter-fill" style={{ width: '65%' }}></div>
                    </div>
                  </div>
                  <ul className="payouts">
                    <li><span>Chapa payout</span><b>ETB 200,000</b><span className="chip ok">Sent</span></li>
                    <li><span>Next payout</span><b>ETB 129,600</b><span className="chip">Pending</span></li>
                  </ul>
                </div>
              </div>

              <div>
                <p className="eyebrow">For organizers</p>
                <h2 id="org-title">Run it from one place.</h2>
                <p className="lede">Publish the event, watch the sales come in and follow what you are owed.</p>
                <ol className="steps">
                  <li className="step">
                    <span className="tag" style={{ '--c': '#ff4d8d' } as React.CSSProperties}>Before</span>
                    <div>
                      <h3>Event publishing</h3>
                      <p>Create an event page with the details, the venue and a link to your banner. Add ticket types with prices in birr and a capacity, then publish when you are ready.</p>
                    </div>
                  </li>
                  <li className="step">
                    <span className="tag" style={{ '--c': '#ffd21f' } as React.CSSProperties}>During</span>
                    <div>
                      <h3>Event management</h3>
                      <p>See who has bought and how many have arrived. Scan tickets at the door with a phone, and edit details without starting over.</p>
                    </div>
                  </li>
                  <li className="step">
                    <span className="tag" style={{ '--c': '#1ed6a0' } as React.CSSProperties}>After</span>
                    <div>
                      <h3>Sales and settlements</h3>
                      <p>Follow revenue, platform fees and refunds per event, and see what is owed to you from the same dashboard.</p>
                    </div>
                  </li>
                </ol>
              </div>
            </div>

            {/* Subblock 2: Everything a ticket sale needs */}
            <div className="org-subblock">
              <div>
                <p className="eyebrow">Capabilities</p>
                <h3 className="subheading-display">Everything a ticket sale needs</h3>
              </div>

              <div className="org-features-grid">
                <div className="org-feature-card">
                  <div className="org-feature-card-header">
                    <span className="trust-number">01</span>
                    <span className="chip">Tiered pricing</span>
                  </div>
                  <h4>Ticket types, your way</h4>
                  <p>Early Bird, VIP or free. Set prices, quantities and a maximum per person.</p>
                </div>

                <div className="org-feature-card">
                  <div className="org-feature-card-header">
                    <span className="trust-number">02</span>
                    <span className="chip">Guest list</span>
                  </div>
                  <h4>Attendee list and CSV export</h4>
                  <p>Search who is coming, see who has checked in, and export the list for your team.</p>
                </div>

                <div className="org-feature-card">
                  <div className="org-feature-card-header">
                    <span className="trust-number">03</span>
                    <span className="chip">Fast scan</span>
                  </div>
                  <h4>Scan at the door</h4>
                  <p>Scan QR tickets with a phone. Used, forged and wrong-event tickets are flagged on the spot.</p>
                </div>

                <div className="org-feature-card">
                  <div className="org-feature-card-header">
                    <span className="trust-number">04</span>
                    <span className="chip">Live metrics</span>
                  </div>
                  <h4>Sales and check-in analytics</h4>
                  <p>Tickets sold per day, revenue and check-in rate, all in birr.</p>
                </div>
              </div>
            </div>

            {/* Subblock 3: Start hosting in three steps */}
            <div className="org-subblock">
              <div>
                <p className="eyebrow">Start hosting</p>
                <h3 className="subheading-display">From attendee to organizer in three steps.</h3>
              </div>

              <div className="onboarding-grid">
                <div className="onboarding-card">
                  <span className="onboarding-num">1</span>
                  <h4>Create an account</h4>
                  <p>Sign up like any attendee. It takes a minute.</p>
                </div>

                <div className="onboarding-card">
                  <span className="onboarding-num">2</span>
                  <h4>Apply to host</h4>
                  <p>Tell us about you or your business. Our team reviews every application and emails you the result.</p>
                </div>

                <div className="onboarding-card">
                  <span className="onboarding-num">3</span>
                  <h4>Publish and sell</h4>
                  <p>Once approved, create your event, add ticket types and publish.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ SECTION */}
        <section className="section faq-section" id="faq" aria-labelledby="faq-title">
          <div className="wrap">
            <div className="section-head">
              <span className="eyebrow">Clear terms</span>
              <h2 id="faq-title">Questions<br />answered.</h2>
            </div>

            <ul className="faq-list mt-8">
              {FAQ_ITEMS.map((item, index) => {
                const isOpen = openFaq === index;
                return (
                  <li key={index} className="faq-item">
                    <button
                      type="button"
                      className="faq-question-btn cursor-pointer"
                      onClick={() => toggleFaq(index)}
                      aria-expanded={isOpen}
                    >
                      <div className="faq-question-left">
                        <span className="faq-num">0{index + 1}</span>
                        <h3 className="faq-question-title">{item.q}</h3>
                      </div>
                      <span className="faq-icon" aria-hidden="true">
                        {isOpen ? '−' : '+'}
                      </span>
                    </button>
                    <div
                      className="faq-answer"
                      style={{
                        maxHeight: isOpen ? '360px' : '0px',
                        opacity: isOpen ? 1 : 0,
                      }}
                    >
                      <div className="faq-answer-inner">
                        <p>{item.a}</p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* CALL TO ACTION */}
        <section className="section cta" id="start" aria-labelledby="cta-title">
          <div className="wrap">
            <div className="cta-head">
              <h2 className="cta-heading" id="cta-title">
                Find it.<br />Fill it.
              </h2>
            </div>
            <div className="panels">
              <button
                type="button"
                className="panel solid text-left cursor-pointer"
                onClick={() => router.push(ROUTES.EXPLORE)}
              >
                <span>
                  <span className="tag">I&apos;m going</span>
                  <strong>Find events near you</strong>
                </span>
                <span className="arrow" aria-hidden="true">
                  →
                </span>
              </button>
              <button
                type="button"
                className="panel text-left cursor-pointer"
                onClick={() => router.push(ROUTES.ORGANIZER.DASHBOARD)}
              >
                <span>
                  <span className="tag">I&apos;m hosting</span>
                  <strong>Publish your event</strong>
                </span>
                <span className="arrow" aria-hidden="true">
                  →
                </span>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer>
        <div className="wrap foot">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="brand flex items-center gap-2 font-display font-black cursor-pointer"
          >
            <LogoMark />
            <span>Rally</span>
          </button>
          <span>By <a href="https://merga.me" target="_blank">Mag</a> © 2026 Rally</span>
        </div>
      </footer>
    </div>
  );
}

