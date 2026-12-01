<div align="center">

<img src="./frontend/public/assets/rally-hero.jpg" alt="Rally — Find Your Crowd" width="100%" />

<br /><br />

# RALLY

**Find your crowd. Book in birr. Walk in with a QR code.**

[![Live App](https://img.shields.io/badge/Live_App-rally--jet--seven.vercel.app-0a0a0f?style=for-the-badge&logo=vercel&logoColor=white)](https://rally-jet-seven.vercel.app/)
[![Payments](https://img.shields.io/badge/Payments-Chapa_(ETB)-1ed6a0?style=for-the-badge)](https://chapa.co/)
[![Ticketing](https://img.shields.io/badge/Entry-Signed_QR_Pass-ff4d8d?style=for-the-badge)](#event--ticketing-flow)

</div>

---

## The Product

**Rally** is a modern event discovery and digital ticketing platform built for live experiences — from tech summits and concerts to art exhibitions and cultural nights. It bridges the gap between discovering an event online, paying seamlessly from your phone in **Ethiopian Birr (ETB)** via **Chapa**, and walking through the venue doors with a cryptographically signed **QR ticket**.

---

## Built Around Two Core Experiences

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🎟️ For Attendees</h3>
      <p><em>Discover what’s on, lock in your spot, and keep every pass in your pocket.</em></p>
      <ul>
        <li><strong>Curated Discovery:</strong> Search live events and filter by category, city, or date.</li>
        <li><strong>10-Minute Ticket Hold:</strong> Select a tier and quantity while Rally reserves your inventory during checkout.</li>
        <li><strong>Chapa & Free Passes:</strong> Pay securely in ETB through Chapa hosted checkout, or claim free tickets instantly.</li>
        <li><strong>Verified QR Wallet:</strong> Access all confirmed orders and signed QR passes under <em>My Tickets</em>.</li>
        <li><strong>Organizer Onboarding:</strong> Apply directly from your profile to start hosting events.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🎤 For Organizers</h3>
      <p><em>Launch event pages in minutes, track live sales, and run fast door check-ins.</em></p>
      <ul>
        <li><strong>Event Publishing:</strong> Create rich event listings with schedules, venue details, banners, and custom tiers.</li>
        <li><strong>Tier & Limit Controls:</strong> Configure paid or free ticket tiers, total capacity, and per-attendee purchase limits.</li>
        <li><strong>Camera Door Scanner:</strong> Scan attendee QR codes at the gate with instant <em>Valid</em>, <em>Already Used</em>, or <em>Wrong Event</em> feedback.</li>
        <li><strong>Live Sales & Attendees:</strong> Monitor ticket velocity, revenue summaries, and searchable attendee rosters.</li>
        <li><strong>CSV Export:</strong> Download clean attendee lists per event for on-site operations.</li>
      </ul>
    </td>
  </tr>
</table>

---

## Event & Ticketing Flow

How **Organizers**, **Attendees**, **Rally**, and **Chapa** interact from event creation to venue entry:

```mermaid
sequenceDiagram
    autonumber
    actor Organizer
    participant Rally as Rally Platform
    actor Attendee
    participant Chapa as Chapa Checkout

    Organizer->>Rally: Create event, configure tiers & publish
    Attendee->>Rally: Browse discovery & select ticket tier
    Rally-->>Attendee: Create PENDING order (10-min inventory hold)
    Attendee->>Rally: Click Pay Now
    Rally->>Chapa: Initialize checkout session (ETB)
    Chapa-->>Attendee: Redirect to Chapa hosted payment page
    Attendee->>Chapa: Complete payment
    Chapa-->>Rally: Server-to-server webhook verification
    Chapa-->>Attendee: Redirect back to Rally order page
    Rally-->>Attendee: Confirm PAID order & issue signed QR tickets
    Attendee->>Organizer: Show QR pass at venue door
    Organizer->>Rally: Scan QR code via door check-in
    Rally-->>Organizer: Validate signature & mark ticket USED
```

---

## Tech Stack

<div align="center">

<img src="https://skillicons.dev/icons?i=nextjs,react,ts,tailwind,redux,nodejs,express,prisma,postgres,supabase,docker,vercel,azure" alt="Rally Tech Stack" />

<br /><br />

| Surface | Core Technologies |
| :--- | :--- |
| **Web Frontend** | Next.js (App Router), React, TypeScript, Tailwind CSS, Redux Toolkit (RTK Query), Zod |
| **API Backend** | Node.js, Express, Prisma ORM, PostgreSQL (Supabase), Chapa Payments, Docker |
| **Deployment** | Vercel (Frontend) & Azure (Containerized Backend API) |

</div>

---

## Technical Documentation

Looking to run the codebase locally, inspect API contracts, or review architectural decisions?

| Document | What’s Inside |
| :--- | :--- |
| [**Frontend README**](./frontend/README.md) | App composition, RTK Query data layer, local setup, and deployment configuration |
| [**Backend README**](./backend/README.md) | Express API setup, Prisma migrations, environment variables, and container usage |
