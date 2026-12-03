//! The game's rules, with no dependencies: one module per topic, tests beside the code.
//!
//! A game is a [`game::Game`]: the module loads one from its rows, plays an [`turn::Intent`] on it
//! with [`game::Game::play`], and writes back what changed.

pub mod access;
pub mod board;
pub mod event;
pub mod game;
pub mod kind;
pub mod name;
pub mod refusal;
pub mod setup;
pub mod turn;
pub mod work;

#[cfg(test)]
mod fixture;
